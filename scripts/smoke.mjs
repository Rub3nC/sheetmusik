// Headless walkthrough of the practice flow in a phone-landscape viewport.
// Usage: npm run build && npx vite preview --port 4173 &  node scripts/smoke.mjs [baseUrl] [screenshotDir]
import { chromium, devices } from 'playwright'
import path from 'node:path'
import assert from 'node:assert/strict'

// Phones report a real audio output latency (often 100–300 ms); desktop headless reports ~0.
// Emulate it so code paths that compensate for latency are exercised.
const emulatePhoneLatency = (c) =>
  c.addInitScript(() =>
    Object.defineProperty(AudioContext.prototype, 'outputLatency', { get: () => 0.25 }),
  )

const [base = 'http://localhost:4173/', out = '.'] = process.argv.slice(2)
const fixture = path.resolve('test/fixtures/marriage-damour-1-4.musicxml')
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] })
await emulatePhoneLatency(ctx)
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
// Verovio logs these two when step 2 deliberately imports a broken file; anything else is a failure.
const expectedConsoleErrors =
  /^\[Error\] (The tree of the MEI data cannot be parsed|Error importing data)/
page.on('console', (m) => {
  if (m.type() === 'error' && !expectedConsoleErrors.test(m.text()))
    errors.push(`console.error: ${m.text()}`)
})
const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) })
const step = (s) => console.log(`✓ ${s}`)
const btn = (name) => page.getByRole('button', { name, exact: true })
const playReady = () =>
  page.waitForFunction(
    () => document.querySelector('button[aria-label="Play"]')?.disabled === false,
    null,
    { timeout: 30000 },
  )

// Positions (content px) of the loop marker and the playback cursor's left edge.
const geometry = () =>
  page.evaluate(() => {
    const content = document.querySelector('.score-content').getBoundingClientRect()
    const loop = document.querySelector('.loop-marker').getBoundingClientRect()
    const ph = document.querySelector('.cursor')
    const m = /translateX\(([-\d.]+)px\)/.exec(ph.style.transform)
    return {
      loop: {
        left: loop.left - content.left,
        right: loop.right - content.left,
        shown: getComputedStyle(document.querySelector('.loop-marker')).display !== 'none',
      },
      cursor: m ? Number(m[1]) : null,
    }
  })
// Client x of bar n's centre, scrolling the score first if the bar is off-screen.
const barX = (n) =>
  page.evaluate((n) => {
    const area = document.querySelector('.score-area')
    const a = area.getBoundingClientRect()
    let r = document
      .querySelectorAll('g.measure')
      [n - 1].querySelector('g.staff')
      .getBoundingClientRect()
    if (r.left < a.left || r.right > a.right) {
      area.scrollLeft += r.left - a.left - 40
      r = document
        .querySelectorAll('g.measure')
        [n - 1].querySelector('g.staff')
        .getBoundingClientRect()
    }
    return r.left + Math.min(r.width / 2, (a.right - r.left) / 2)
  }, n)
const clickBar = async (n) => {
  const x = await barX(n)
  const box = await page.locator('.score-area').boundingBox()
  await page.mouse.click(x, box.y + box.height / 2)
}

// 1. Empty library and import.
await page.goto(base)
await btn('Import MusicXML').first().waitFor()
assert.ok(await page.getByText('No scores yet.').isVisible())
await page.locator('input[type=file]').setInputFiles(fixture)
await page.getByText("Marriage D' Amour").waitFor({ timeout: 30000 })
step('import from file into empty library')

// 2. Invalid file shows an error naming the file.
await page
  .locator('input[type=file]')
  .setInputFiles({ name: 'broken.musicxml', mimeType: 'text/xml', buffer: Buffer.from('nope') })
await page.getByRole('alert').waitFor()
assert.match(await page.getByRole('alert').textContent(), /broken\.musicxml/)
step('invalid file rejected with error naming the file')
await shot('01-library')

// 3. Open practice view.
await page.getByText("Marriage D' Amour").click()
await page.locator('.score-content > svg').waitFor({ timeout: 30000 })
await playReady()
step('practice view opens; piano loaded')

// 3b. Tap a bar while stopped: it becomes the start position; return-to-start goes there.
await clickBar(3)
const startMark = await page.evaluate(() => {
  const content = document.querySelector('.score-content').getBoundingClientRect()
  const m = document.querySelector('.start-marker')
  const staff = document
    .querySelectorAll('g.measure')[2]
    .querySelector('g.staff')
    .getBoundingClientRect()
  return {
    shown: getComputedStyle(m).display !== 'none',
    left: m.getBoundingClientRect().left - content.left,
    bar3: staff.left - content.left,
    bar3Right: staff.right - content.left,
  }
})
assert.ok(
  startMark.shown && Math.abs(startMark.left - startMark.bar3) < 3,
  JSON.stringify(startMark),
)
await page.waitForTimeout(100)
const inBar3 = (x) => x >= startMark.bar3 - 8 && x < startMark.bar3Right
assert.ok(inBar3((await geometry()).cursor), 'cursor moves to the tapped bar')
await btn('Return to start').click()
await page.waitForTimeout(100)
assert.ok(inBar3((await geometry()).cursor), 'return-to-start goes to the selected bar')
step('tapping bar 3 marks it as start and moves the cursor there; return-to-start goes there')

// 4. Note names toggle.
await btn('(G)').click()
const labels = await page.$$eval('.note-name', (ts) =>
  ts.map((t) => getComputedStyle(t).display !== 'none' && t.textContent),
)
assert.ok(labels.filter(Boolean).length === 67)
assert.ok(labels.includes('B♭') && labels.includes('E♭'))
step('names on: 67 labels including B♭ and E♭')

// 4b. Zoom: default fits the staves; zoom in grows the score and keeps staves in view.
const scoreMetrics = () =>
  page.evaluate(() => {
    const area = document.querySelector('.score-area').getBoundingClientRect()
    const svg = document.querySelector('.score-content > svg').getBoundingClientRect()
    const staves = [...document.querySelector('g.measure').querySelectorAll(':scope > g.staff')]
    const top = Math.min(...staves.map((s) => s.getBoundingClientRect().top))
    const bottom = Math.max(...staves.map((s) => s.getBoundingClientRect().bottom))
    return {
      areaH: area.height,
      areaTop: area.top,
      areaBottom: area.bottom,
      svgH: svg.height,
      staffTop: top,
      staffBottom: bottom,
    }
  })
const m0 = await scoreMetrics()
assert.ok(
  m0.staffBottom - m0.staffTop > m0.areaH * 0.5,
  `staves fill the area (${JSON.stringify(m0)})`,
)
step(
  `default zoom fits the staves (${Math.round(((m0.staffBottom - m0.staffTop) / m0.areaH) * 100)}% of the height)`,
)
await btn('Zoom in').click()
const m1 = await scoreMetrics()
assert.ok(
  Math.abs(m1.svgH / m0.svgH - 1.25) < 0.02,
  `zoom in grows by 25% (${m0.svgH} → ${m1.svgH})`,
)
assert.ok(m1.staffTop < m1.areaBottom && m1.staffBottom > m1.areaTop, 'staves still in view')
step('zoom in grows the score 25% and keeps the staves in view')

// 4c. Full screen toggle.
await btn('Full screen').click()
await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 3000 })
await btn('Exit full screen').click()
await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 })
step('full screen enters and exits')

// 5. Tempo bounds and display.
await btn('Slower').click()
await btn('Slower').click()
assert.match(await page.locator('.tempo-value').textContent(), /90%.*♩=90/)
step('tempo 90% shows ♩=90')

// 6. Loop bars 2–3.
await btn('Choose loop bars').click()
await clickBar(2)
await clickBar(3)
await page.getByText('🔁 2–3').waitFor()
const g = await geometry()
assert.ok(g.loop.shown)
step('loop 2–3 selected and marked')
const visibleLabels = await page.$$eval(
  '.note-name',
  (ts) => ts.filter((t) => t.getBoundingClientRect().width > 0).length,
)
assert.ok(visibleLabels > 0, 'note names still visible after loop selection')
step('note names stay visible after loop selection')
await shot('02-loop')

// 7. Play inside loop: starts at bar 2 and wraps.
await btn('Play').click()
await page.waitForTimeout(300)
const start = (await geometry()).cursor
assert.ok(
  start >= g.loop.left - 8 && start < g.loop.left + 0.15 * (g.loop.right - g.loop.left),
  `playback starts at loop start (${start} vs ${g.loop.left})`,
)
// bars 2–3 = 7 quarter notes at 90 qpm ≈ 4.7 s; sample for 6.5 s and require a wrap and staying inside.
let wrapped = false
let prev = start
for (let i = 0; i < 26; i++) {
  await page.waitForTimeout(250)
  const x = (await geometry()).cursor
  assert.ok(x >= g.loop.left - 8 && x <= g.loop.right, `cursor stays in loop (${x})`)
  if (x < prev - 50) wrapped = true
  prev = x
}
assert.ok(wrapped, 'loop wrapped back to start')
step('looping plays bars 2–3 repeatedly')
const sounding = await page.evaluate(() => ({
  notes: document.querySelectorAll('g.note.active').length,
  keys: document.querySelectorAll('rect.key.lit').length,
}))
assert.ok(sounding.notes > 0 && sounding.keys > 0)
step(`highlights while playing (${sounding.notes} notes, ${sounding.keys} keys)`)
// The most recently started sounding notes sit inside the cursor box (its target position, so the
// 70 ms slide animation doesn't matter). Earlier, longer notes may still sound to its left.
for (let i = 0; i < 8; i++) {
  const r = await page.evaluate(() => {
    const content = document.querySelector('.score-content').getBoundingClientRect()
    const cur = document.querySelector('.cursor')
    const left = Number(/translateX\(([-\d.]+)px\)/.exec(cur.style.transform)[1])
    const right = left + parseFloat(cur.style.width)
    const heads = [...document.querySelectorAll('g.note.active > g.notehead')].map((h) => {
      const b = h.getBoundingClientRect()
      return b.left + b.width / 2 - content.left
    })
    return { left, right, newest: heads.length ? Math.max(...heads) : null }
  })
  if (r.newest !== null)
    assert.ok(
      r.newest >= r.left && r.newest <= r.right,
      `newest note inside cursor ${JSON.stringify(r)}`,
    )
  await page.waitForTimeout(170)
}
step('cursor box surrounds the sounding notes')
await shot('03-playing-loop')
await btn('Pause').click()
await page.waitForTimeout(150)
assert.equal(await page.evaluate(() => document.querySelectorAll('rect.key.lit').length), 0)
step('pause clears highlights')

// 8. Persistence: reload and reopen.
await page.waitForTimeout(600) // settings save is debounced
await page.reload()
await page.getByText("Marriage D' Amour").click()
await playReady()
assert.match(await page.locator('.tempo-value').textContent(), /90%/)
await page.getByText('🔁 2–3').waitFor()
assert.equal(await btn('(G)').getAttribute('aria-pressed'), 'true')
const m2 = await scoreMetrics()
assert.ok(Math.abs(m2.svgH / m1.svgH - 1) < 0.02, `zoom restored (${m1.svgH} vs ${m2.svgH})`)
step('tempo, loop, names and zoom restored after reload')

// 9. Delete with confirm.
await btn('Back to library').click()
await page.getByRole('button', { name: "Delete Marriage D' Amour" }).click()
await btn('Delete').click()
await page.getByText('No scores yet.').waitFor()
step('delete with confirm empties the library')

assert.deepEqual(errors, [])
console.log('All smoke checks passed')
await browser.close()
