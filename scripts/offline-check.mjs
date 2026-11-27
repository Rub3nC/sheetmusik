// Verifies PWA installability (Chrome's own check) and fully offline practice after first load.
// Usage: npm run build && npx vite preview --port 4173 &  node scripts/offline-check.mjs [baseUrl]
import { chromium, devices } from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'

const base = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] })
const page = await ctx.newPage()
const btn = (name) => page.getByRole('button', { name, exact: true })

await page.goto(base)
await page.evaluate(() => navigator.serviceWorker.ready)
await page.reload() // let the service worker control the page
await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 })

const cdp = await ctx.newCDPSession(page)
const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
assert.deepEqual(installabilityErrors, [], JSON.stringify(installabilityErrors))
const manifest = await (await page.request.get(new URL('manifest.webmanifest', base).href)).json()
assert.equal(manifest.display, 'fullscreen')
assert.equal(manifest.orientation, 'landscape')
console.log('✓ installable (no Chrome installability errors), fullscreen + landscape manifest')

// Wait for the precache to finish (all entries in Cache Storage).
await page.waitForFunction(
  async () => {
    const keys = await caches.keys()
    let n = 0
    for (const k of keys) n += (await (await caches.open(k)).keys()).length
    return n >= 40
  },
  null,
  { timeout: 60000, polling: 500 },
)
console.log('✓ precache populated')

await page
  .locator('input[type=file]')
  .setInputFiles(path.resolve('test/fixtures/marriage-damour-1-4.musicxml'))
await page.getByText("Marriage D' Amour").waitFor({ timeout: 30000 })

await ctx.setOffline(true)
await page.reload()
await page.getByText("Marriage D' Amour").click()
await page.locator('.score-content > svg').waitFor({ timeout: 30000 })
await page.waitForFunction(
  () => document.querySelector('button[aria-label="Play"]')?.disabled === false,
  null,
  { timeout: 30000 },
)
await btn('Play').click()
await page.waitForTimeout(1500)
const lit = await page.evaluate(() => document.querySelectorAll('rect.key.lit').length)
assert.ok(lit > 0)
console.log('✓ offline: library score renders, piano samples load, playback lights keys')
await browser.close()
