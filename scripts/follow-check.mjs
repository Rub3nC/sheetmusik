// Verifies auto-follow scrolling, manual-scroll override with the Follow button, and the keyboard following the music.
import { chromium, devices } from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'

// Phones report a real audio output latency (often 100–300 ms); desktop headless reports ~0.
// Emulate it so code paths that compensate for latency are exercised.
const emulatePhoneLatency = (c) =>
  c.addInitScript(() =>
    Object.defineProperty(AudioContext.prototype, 'outputLatency', { get: () => 0.25 }),
  )
const base = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] })
await emulatePhoneLatency(ctx)
const page = await ctx.newPage()
const btn = (name) => page.getByRole('button', { name, exact: true })
const scrollLeft = () => page.evaluate(() => document.querySelector('.score-area').scrollLeft)
const kbView = () =>
  page.evaluate(() => {
    const g = document.querySelector('svg.keyboard > g')
    const m = /translate\(([-\d.]+)/.exec(g.getAttribute('transform'))
    return Number(m[1])
  })
const litVisible = () =>
  page.evaluate(() => {
    const area = document.querySelector('.keyboard-area').getBoundingClientRect()
    return [...document.querySelectorAll('rect.key.lit')].every((r) => {
      const b = r.getBoundingClientRect()
      return b.left >= area.left - 1 && b.right <= area.right + 1
    })
  })

await page.goto(base)
await page
  .locator('input[type=file]')
  .setInputFiles(path.resolve('test/fixtures/long-scales.musicxml'))
await page.getByText('Long Scales').click()
await page.waitForFunction(
  () => document.querySelector('button[aria-label="Play"]')?.disabled === false,
  null,
  { timeout: 30000 },
)
const kb0 = await kbView()
await btn('Play').click()

let maxScroll = 0
let allLitVisible = true
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(250)
  maxScroll = Math.max(maxScroll, await scrollLeft())
  allLitVisible &&= await litVisible()
}
assert.ok(maxScroll > 200, `score auto-scrolled (${maxScroll}px)`)
console.log(`✓ auto-follow scrolled the score (${Math.round(maxScroll)}px)`)
assert.notEqual(await kbView(), kb0)
assert.ok(allLitVisible, 'every lit key stayed inside the visible keyboard')
console.log('✓ keyboard range moved with the music; lit keys always visible')

// User swipes the score: follow stops and the Follow button appears.
const box = await page.locator('.score-area').boundingBox()
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.mouse.wheel(-5000, 0) // swipe back to the beginning, away from the cursor
await btn('Follow ▸').waitFor({ timeout: 3000 })
await page.waitForTimeout(700) // let the wheel's own smooth scroll settle
const afterSwipe = await scrollLeft()
await page.waitForTimeout(2500)
assert.ok(Math.abs((await scrollLeft()) - afterSwipe) < 5, 'no auto-scroll while follow is off')
console.log('✓ manual scroll pauses follow and shows the Follow button')
await btn('Follow ▸').click()
await page.waitForTimeout(1000)
const ph = await page.evaluate(() =>
  Number(/translateX\(([-\d.]+)px\)/.exec(document.querySelector('.cursor').style.transform)[1]),
)
const sl = await scrollLeft()
const w = await page.evaluate(() => document.querySelector('.score-area').clientWidth)
assert.ok(ph >= sl && ph <= sl + w, `cursor back in view after Follow (${ph} in ${sl}..${sl + w})`)
console.log('✓ Follow button resumes auto-scroll')
await browser.close()
