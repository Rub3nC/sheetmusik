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
// Record every metronome / count-in click the app schedules (see src/audio/click.ts).
await ctx.addInitScript(() => {
  window.__sheetmusikClicks = []
  window.__sheetmusikNotes = []
})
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
// Buttons show icons, never emoji (♩ in the tempo label is text), and icon-only buttons have names.
const iconAudit = () =>
  page.evaluate(() => {
    const emoji = /\p{Extended_Pictographic}/u
    const bad = []
    for (const b of document.querySelectorAll('button, [role="button"], [role="switch"]')) {
      if (b.closest('[aria-hidden="true"]')) continue // the control bar's measuring copy
      const text = (b.textContent ?? '').replace('♩', '').trim()
      const name = b.getAttribute('aria-label') || b.getAttribute('title') || text
      if (emoji.test(b.textContent ?? '')) bad.push(`emoji in "${b.textContent}"`)
      if (!name) bad.push(`unnamed button ${b.outerHTML.slice(0, 80)}`)
    }
    return bad
  })
// The page itself must never be wider than the screen (mobile Chrome would zoom out to fit it).
const pageOverflow = () =>
  page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }))
const assertNoPageOverflow = async (where) => {
  const o = { ...(await pageOverflow()), viewport: page.viewportSize().width }
  // On a phone the layout viewport grows to fit wide content, so compare with the real width.
  assert.ok(
    o.scroll <= o.viewport && o.inner <= o.viewport,
    `${where}: page wider than the screen ${JSON.stringify(o)}`,
  )
}
const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) })
const step = (s) => console.log(`✓ ${s}`)
const btn = (name) => page.getByRole('button', { name, exact: true })
const loopButton = (label) =>
  page.getByRole('button', { name: 'Choose loop bars', exact: true }).filter({ hasText: label })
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
assert.deepEqual(await iconAudit(), [], 'library: no emoji, every button named')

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
assert.deepEqual(await iconAudit(), [], 'practice: no emoji, every button named')
await assertNoPageOverflow('practice view')
step('no emoji icons; every icon-only button has a name')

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
await btn('Note names').click()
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
// Popovers render into <body>, which is inside the full-screen element (document.documentElement).
await btn('Metronome settings').click()
await page.locator('.metronome-panel').waitFor()
assert.ok(await page.getByRole('switch', { name: 'Count-in', exact: true }).isVisible())
await page.keyboard.press('Escape')
await page.locator('.metronome-panel').waitFor({ state: 'detached' })
await btn('Exit full screen').click()
await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 })
step('full screen enters and exits')

// 4d. When the score area changes size (full screen on a phone, rotation), the staves stay in view.
const staffInArea = async () => {
  const m = await scoreMetrics()
  return m.staffTop >= m.areaTop - 1 && m.staffBottom <= m.areaBottom + 1 ? true : m
}
await btn('Fit staves').click() // zoom 1: the staves fit the area exactly
const vp = page.viewportSize()
for (const h of [vp.height + 120, vp.height]) {
  await page.setViewportSize({ width: vp.width, height: h })
  await page.waitForTimeout(300)
  const ok = await staffInArea()
  assert.equal(ok, true, `staves inside the score area at height ${h}: ${JSON.stringify(ok)}`)
}
await btn('Zoom in').click() // back to the zoom the persistence check expects
step('staves stay in view after the score area grows and shrinks')

// 5. Tempo bounds and display.
await btn('Slower').click()
await btn('Slower').click()
assert.match(await page.locator('.controls .tempo-value').textContent(), /90%.*♩=90/)
step('tempo 90% shows ♩=90')

// 6. Loop bars 2–3. While choosing, the instruction shows over the score and the bar keeps its width.
const barItems = () =>
  page.evaluate(() =>
    [...document.querySelector('.controls').children].map(
      (e) => e.getAttribute('data-item') ?? 'more',
    ),
  )
const itemsBefore = await barItems()
await btn('Choose loop bars').click()
await page.locator('.loop-hint', { hasText: 'first bar' }).waitFor()
assert.deepEqual(await barItems(), itemsBefore, 'bar unchanged while choosing the first bar')
await clickBar(2)
await page.locator('.loop-hint', { hasText: 'last bar' }).waitFor()
await clickBar(3)
await loopButton('2–3').waitFor()
await page.locator('.loop-hint').waitFor({ state: 'detached' })
step('loop selection prompts over the score without changing the bar')
const g = await geometry()
assert.ok(g.loop.shown)
step('loop 2–3 selected and marked')
// The real phone's browser viewport in landscape (Chrome's address bar shown) is 774×253 CSS px.
{
  const vp = page.viewportSize()
  await page.setViewportSize({ width: 774, height: 253 })
  await page.waitForTimeout(200)
  const overflow = await page.evaluate(() => {
    const c = document.querySelector('.controls')
    return c.scrollWidth - c.clientWidth
  })
  assert.ok(
    overflow <= 0,
    `control bar fits a 774 px wide phone with a loop set (overflow ${overflow})`,
  )
  await assertNoPageOverflow('774×253')
  // With the hand toggle and a loop set, zoom (lowest priority) moves into the More menu.
  assert.ok(await btn('More controls').isVisible(), 'More menu at 774 px with a loop set')
  assert.equal(await btn('Zoom in').count(), 0, 'zoom is in the More menu at 774 px')
  for (const name of [
    'Return to start',
    'Clear loop',
    'Note names',
    'Hands: both',
    'Metronome settings',
    'Full screen',
  ])
    assert.ok(await btn(name).isVisible(), `${name} in the bar at 774 px`)
  await page.setViewportSize(vp)
  await page.waitForTimeout(200)
}
step('774 px with a loop: no overflow, zoom in the More menu, every other control in the bar')

// The bar never scrolls or clips at any width.
{
  const vp = page.viewportSize()
  const bad = []
  for (let w = 900; w >= 360; w -= 9) {
    await page.setViewportSize({ width: w, height: 300 })
    await page.waitForTimeout(40)
    const r = await page.evaluate(() => {
      const c = document.querySelector('.controls')
      const box = c.getBoundingClientRect()
      const out = [...c.children].some((e) => e.getBoundingClientRect().right > box.right + 0.5)
      return { overflow: c.scrollWidth - c.clientWidth, out }
    })
    if (r.overflow > 0 || r.out) bad.push({ w, ...r })
  }
  assert.deepEqual(
    bad,
    [],
    `control bar never overflows from 900 px down to 360 px: ${JSON.stringify(bad)}`,
  )
  await page.setViewportSize(vp)
  await page.waitForTimeout(200)
}
step('control bar never overflows at any width from 900 px to 360 px')

// Portrait: the More menu holds what doesn't fit, and its settings work.
{
  const vp = page.viewportSize()
  await page.setViewportSize({ width: 369, height: 696 })
  await page.waitForTimeout(300)
  const overflow = await page.evaluate(() => {
    const c = document.querySelector('.controls')
    return c.scrollWidth - c.clientWidth
  })
  assert.ok(overflow <= 0, `no overflow in portrait (${overflow})`)
  await assertNoPageOverflow('portrait 369×696')
  for (const name of ['Back to library', 'Play', 'Slower', 'Faster', 'Choose loop bars'])
    assert.ok(await btn(name).isVisible(), `${name} stays in the bar in portrait`)
  await btn('More controls').click()
  const menu = page.getByRole('menu')
  await menu.waitFor()
  for (const [role, name] of [
    ['menuitem', 'Zoom in'],
    ['menuitem', 'Full screen'],
    ['menuitemcheckbox', 'Note names'],
    ['menuitemcheckbox', 'Metronome'],
    ['menuitemcheckbox', 'Count-in'],
    ['menuitemcheckbox', 'Accent'],
    ['menuitemcheckbox', 'Loop on'],
    ['menuitemradio', 'Both hands'],
    ['menuitemradio', 'Right hand — you play'],
    ['menuitemradio', 'Left hand — you play'],
  ])
    assert.ok(
      await menu.getByRole(role, { name, exact: true }).isVisible(),
      `${name} in the More menu`,
    )
  const names = menu.getByRole('menuitemcheckbox', { name: 'Note names', exact: true })
  const shown = () =>
    page.$$eval(
      '.note-name',
      (ts) => ts.filter((t) => getComputedStyle(t).display !== 'none').length,
    )
  const before = await shown()
  await names.click()
  await page.waitForTimeout(150)
  assert.equal(await names.getAttribute('aria-checked'), 'false', 'menu reflects the new state')
  assert.ok((await shown()) === 0 && before > 0, 'note names hidden from the menu')
  await names.click()
  await page.waitForTimeout(150)
  assert.ok((await shown()) > 0, 'note names shown again from the menu')
  const right = menu.getByRole('menuitemradio', { name: 'Right hand — you play', exact: true })
  await right.click()
  await page.waitForTimeout(150)
  assert.equal(await right.getAttribute('aria-checked'), 'true', 'hand chosen from the menu')
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'detached' })
  await page.setViewportSize(vp)
  await page.waitForTimeout(300)
  assert.ok(await btn('Hands: you play right').isVisible(), 'bar shows the hand chosen in the menu')
  await btn('Hands: you play right').click() // → left
  await btn('Hands: you play left').click() // → both
  await btn('Hands: both').waitFor()
}
step('portrait: no overflow, More menu holds the rest and toggles note names')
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

// 7b. Metronome: a click per beat, in time, across the loop wrap, accents on downbeats only.
const takeClicks = (source) =>
  page.evaluate(
    (source) => window.__sheetmusikClicks.splice(0).filter((c) => c.source === source),
    source,
  )
const openMetronome = async () => {
  await btn('Metronome settings').click()
  await page.locator('.metronome-panel').waitFor()
}
const closeMetronome = async () => {
  await page.mouse.click(5, 300) // the backdrop closes the panel
  await page.locator('.metronome-panel').waitFor({ state: 'detached' })
}
const setSwitch = async (name, on) => {
  const sw = page.getByRole('switch', { name, exact: true })
  if ((await sw.getAttribute('aria-checked')) !== String(on)) await sw.click()
  assert.equal(await sw.getAttribute('aria-checked'), String(on))
}
const beatSec = 60 / 90 // 90% of 100 qpm, quarter-note beats in bars 2–3
const gaps = (cs) => cs.slice(1).map((c, i) => c.time - cs[i].time)

await openMetronome()
await setSwitch('Metronome', true)
await closeMetronome()
await takeClicks('metronome')
await btn('Play').click()
await page.waitForTimeout(6000) // > one 4.7 s pass of bars 2–3, so it wraps
let clicks = await takeClicks('metronome')
assert.ok(clicks.length >= 8, `a click per beat (${clicks.length})`)
for (const g of gaps(clicks))
  assert.ok(Math.abs(g - beatSec) < 0.01, `clicks one beat apart, also across the wrap (${g})`)
assert.ok(
  clicks.every((c) => !c.accented),
  'no accents while accent is off',
)
step(`metronome clicks every beat in time across the loop wrap (${clicks.length} clicks)`)

await openMetronome()
await setSwitch('Accent', true)
await closeMetronome()
await takeClicks('metronome')
await page.waitForTimeout(5500)
clicks = await takeClicks('metronome')
// Bars 2 (4/4) and 3 (3/4) alternate: 3 or 2 unaccented clicks between accents.
const accents = clicks.flatMap((c, i) => (c.accented ? [i] : []))
assert.ok(accents.length >= 2, `accents heard (${accents.length})`)
for (const g of accents.slice(1).map((a, i) => a - accents[i] - 1))
  assert.ok(g === 3 || g === 2, `accent only on beat 1 (gap ${g}: ${JSON.stringify(accents)})`)
step('accent falls on beat 1 of each bar only')

await btn('Pause').click()
// Tone schedules ~0.1 s ahead: a click due just before the pause can still be logged right after it.
await page.waitForTimeout(250)
await takeClicks('metronome')
await page.waitForTimeout(1000)
assert.equal((await takeClicks('metronome')).length, 0, 'no clicks while paused')
await openMetronome()
await setSwitch('Metronome', false)
await closeMetronome()
await btn('Play').click()
await page.waitForTimeout(1500)
assert.equal((await takeClicks('metronome')).length, 0, 'no clicks with the metronome off')
await btn('Pause').click()
step('metronome silent when paused or switched off')

// 7c. Count-in: one bar of clicks, the overlay counts 1–4, the cursor and keys wait, then music.
const sample = () =>
  page.evaluate(() => {
    const ph = document.querySelector('.cursor')
    return {
      beat: document.querySelector('.count-in')?.textContent ?? null,
      keys: document.querySelectorAll('rect.key.lit').length,
      notes: document.querySelectorAll('g.note.active').length,
      cursor: Number(/translateX\(([-\d.]+)px\)/.exec(ph.style.transform)?.[1]),
    }
  })
const watch = async (ms) => {
  const out = []
  for (const end = Date.now() + ms; Date.now() < end;) {
    out.push(await sample())
    await page.waitForTimeout(40)
  }
  return out
}
const beatsShown = (samples) =>
  samples.map((s) => s.beat).filter((b, i, a) => b !== null && b !== a[i - 1])

await openMetronome()
await setSwitch('Count-in', true)
await closeMetronome()
await btn('Return to start').click()
await page.waitForTimeout(100)
const startCursor = (await sample()).cursor
await takeClicks('count-in')
await btn('Play').click()
let samples = await watch(3500) // 4 × 0.67 s + 0.25 s latency + margin
const countClicks = await takeClicks('count-in')
assert.equal(countClicks.length, 4, 'four count-in clicks in 4/4')
assert.deepEqual(
  countClicks.map((c) => c.accented),
  [true, false, false, false],
  'first count-in click accented',
)
for (const g of gaps(countClicks)) assert.ok(Math.abs(g - beatSec) < 0.01, `count-in spacing ${g}`)
assert.deepEqual(beatsShown(samples), ['1', '2', '3', '4'], 'overlay counts 1–4')
const counting = samples.filter((s) => s.beat !== null)
assert.ok(
  counting.every((s) => s.keys === 0 && s.notes === 0 && Math.abs(s.cursor - startCursor) < 1),
  'cursor waits and nothing lights during the count-in',
)
const firstLit = samples.findIndex((s) => s.keys > 0)
const lastCount = samples.findLastIndex((s) => s.beat !== null)
assert.ok(firstLit > lastCount, `music starts after the count-in (${firstLit} > ${lastCount})`)
step('count-in: 4 clicks, overlay 1–4, cursor and keys wait, then the music starts')

samples = await watch(5500)
assert.ok(
  samples.every((s) => s.beat === null),
  'no count-in when the loop wraps',
)
assert.ok(
  samples.some((s, i) => i > 0 && s.cursor < samples[i - 1].cursor - 50),
  'loop wrapped',
)
assert.equal((await takeClicks('count-in')).length, 0, 'no count-in clicks on the wrap')
await btn('Pause').click()
step('loop wraps without counting in again')

// 7d. Pausing during the count-in cancels it; tapping a bar restarts it there.
// (Play resumes where the loop pass was paused, and the count-in starts from there.)
await page.waitForTimeout(100) // let the cursor settle on the paused position
const beforePlay = (await sample()).cursor
await btn('Play').click()
await page.waitForFunction(() => document.querySelector('.count-in')?.textContent === '2')
await shot('04-count-in')
await btn('Pause').click()
await page.waitForTimeout(100) // the overlay clears on the next frame
const pausedAt = (await sample()).cursor
samples = await watch(2000)
assert.ok(
  samples.every(
    (s) => s.beat === null && s.keys === 0 && s.notes === 0 && Math.abs(s.cursor - pausedAt) < 1,
  ),
  'pause during the count-in: no music, position unchanged',
)
assert.ok(
  Math.abs(pausedAt - beforePlay) < 1,
  `still where the count-in started (${pausedAt} vs ${beforePlay})`,
)
step('pause during the count-in cancels it')

await page.getByRole('switch', { name: 'Loop on' }).click() // loop off, so a tapped bar plays from there
await takeClicks('count-in')
await btn('Play').click()
await page.waitForFunction(() => document.querySelector('.count-in')?.textContent === '2')
await clickBar(4) // 7/8
samples = await watch(3800) // 7 × 0.33 s + latency + margin
const restarted = await takeClicks('count-in')
assert.equal(restarted.slice(-7).length, 7, 'a new count-in')
assert.equal(restarted.length, 4 + 7, 'first count-in (4), then 7 clicks for the 7/8 bar')
assert.deepEqual(beatsShown(samples).slice(-7), ['1', '2', '3', '4', '5', '6', '7'])
const bar4 = await page.evaluate(() => {
  const content = document.querySelector('.score-content').getBoundingClientRect()
  const r = document
    .querySelectorAll('g.measure')[3]
    .querySelector('g.staff')
    .getBoundingClientRect()
  return { left: r.left - content.left, right: r.right - content.left }
})
const after = samples.filter((s) => s.beat === null && s.keys > 0).at(-1)
assert.ok(
  after && after.cursor >= bar4.left - 8 && after.cursor < bar4.right,
  `playback began at bar 4 (${JSON.stringify({ after, bar4 })})`,
)
await btn('Pause').click()
await page.getByRole('switch', { name: 'Loop on' }).click() // loop back on for the persistence check
step('tapping bar 4 during the count-in restarts it in 7/8 and plays from bar 4')
await shot('04-metronome')

// 7e. Hand practice: the practised hand is silent and its keys are outlined.
const takeNotes = () => page.evaluate(() => window.__sheetmusikNotes.splice(0))
const staves = (notes) => [...new Set(notes.map((n) => n.staff))].sort()
await openMetronome()
await setSwitch('Count-in', false) // start immediately for these checks
await closeMetronome()
await btn('Hands: both').click()
await btn('Hands: you play right').waitFor()
await btn('Return to start').click()
await takeNotes()
await btn('Play').click()
const keySamples = []
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(150)
  keySamples.push(
    await page.evaluate(() => ({
      guideRh: document.querySelectorAll('rect.key.guide.rh').length,
      litRh: document.querySelectorAll('rect.key.lit.rh, rect.key.lit.both').length,
      litLh: document.querySelectorAll('rect.key.lit.lh').length,
    })),
  )
}
await btn('Pause').click()
let notes = await takeNotes()
assert.ok(notes.length > 0, 'the app played notes')
assert.deepEqual(staves(notes), [2], `Right mode: only the left hand sounds (${staves(notes)})`)
assert.ok(
  keySamples.some((k) => k.guideRh > 0),
  'right-hand keys are outlined while playing',
)
assert.ok(
  keySamples.every((k) => k.litRh === 0),
  'no right-hand key is filled in Right mode',
)
assert.ok(
  keySamples.some((k) => k.litLh > 0),
  'left-hand keys light filled',
)
step('Right mode: only the left hand sounds; right-hand keys are outlined, not filled')
await shot('06-hand-right')

await btn('Hands: you play right').click()
await btn('Hands: you play left').click()
await btn('Hands: both').waitFor()
step('the hand control cycles right → left → both')

await btn('Return to start').click()
await takeNotes()
await btn('Play').click()
await page.waitForTimeout(1500)
assert.deepEqual(staves(await takeNotes()), [1, 2], 'Both mode: both hands sound')
assert.equal(
  await page.evaluate(() => document.querySelectorAll('rect.key.guide').length),
  0,
  'no outlined keys in Both mode',
)
// Switch to Left while playing: playback continues and only the right hand sounds from then on.
const cursorBefore = (await geometry()).cursor
await btn('Hands: both').click()
await btn('Hands: you play right').click()
await btn('Hands: you play left').waitFor()
await page.waitForTimeout(300) // notes already scheduled ahead may still log
await takeNotes()
await page.waitForTimeout(2000)
notes = await takeNotes()
assert.ok(notes.length > 0, 'still playing after the switch')
assert.deepEqual(staves(notes), [1], `after switching to Left only the right hand sounds`)
assert.notEqual((await geometry()).cursor, cursorBefore, 'cursor kept moving')
await btn('Pause').click()
step('switching Both → Left mid-play keeps playing; only the right hand sounds after')

await openMetronome()
await setSwitch('Count-in', true) // back on for the persistence check
await closeMetronome()

// 8. Persistence: reload and reopen.
await page.waitForTimeout(600) // settings save is debounced
await page.reload()
await page.getByText("Marriage D' Amour").click()
await playReady()
assert.match(await page.locator('.controls .tempo-value').textContent(), /90%/)
await loopButton('2–3').waitFor()
assert.equal(await btn('Note names').getAttribute('aria-pressed'), 'true')
const m2 = await scoreMetrics()
assert.ok(Math.abs(m2.svgH / m1.svgH - 1) < 0.02, `zoom restored (${m1.svgH} vs ${m2.svgH})`)
await openMetronome()
for (const [name, on] of [
  ['Metronome', 'false'],
  ['Count-in', 'true'],
  ['Accent', 'true'],
])
  assert.equal(
    await page.getByRole('switch', { name, exact: true }).getAttribute('aria-checked'),
    on,
    `${name} restored`,
  )
await page.waitForTimeout(300) // let the popover finish fading in
await shot('05-metronome-panel')
await closeMetronome()
assert.ok(await btn('Hands: you play left').isVisible(), 'hand choice restored')
step('tempo, loop, names, zoom, metronome and hand restored after reload')

// 9. Delete with confirm.
await btn('Back to library').click()
await page.getByRole('button', { name: "Delete Marriage D' Amour" }).click()
const dialog = page.getByRole('alertdialog')
await dialog.getByText("Delete Marriage D' Amour?").waitFor()
await btn('Cancel').click()
await dialog.waitFor({ state: 'detached' })
assert.ok(await page.getByText("Marriage D' Amour").isVisible(), 'Cancel keeps the score')
await page.getByRole('button', { name: "Delete Marriage D' Amour" }).click()
await btn('Delete').click()
await page.getByText('No scores yet.').waitFor()
step('delete with confirm empties the library')

// 10. One-staff score: the hand control is disabled and every note sounds.
await page
  .locator('input[type=file]')
  .setInputFiles(path.resolve('test/fixtures/untitled.musicxml'))
await page.getByText('untitled', { exact: false }).first().waitFor({ timeout: 30000 })
await page.locator('li button').first().click()
await playReady()
const handBtn = btn('Hands: needs a two-staff piano score')
assert.ok(await handBtn.isDisabled(), 'hand control disabled for a one-staff score')
await takeNotes()
await btn('Play').click()
await page.waitForTimeout(1500)
await btn('Pause').click()
notes = await takeNotes()
assert.ok(notes.length > 0 && staves(notes).join() === '1', 'one-staff score plays its notes')
step('one-staff score: hand control disabled, every note sounds')

// 11. Repeats: bars 1 |: 2 3 :| 4 sound 1 2 3 2 3 4, and the second pass lights the drawn notes.
await btn('Back to library').click()
await page.locator('input[type=file]').setInputFiles(path.resolve('test/fixtures/repeat.musicxml'))
await page.getByText('Repeat', { exact: true }).click({ timeout: 30000 })
await playReady()
await takeNotes()
await btn('Play').click()
const t0 = Date.now()
const lit = []
while (Date.now() - t0 < 8000) {
  lit.push({ at: Date.now() - t0, n: await page.locator('g.note.active').count() })
  await page.waitForTimeout(100)
}
notes = await takeNotes()
assert.deepEqual(
  notes.map((n) => n.midi),
  [60, 62, 65, 67, 69, 62, 65, 67, 69, 71],
  'every note of both passes sounds',
)
// 100 qpm: the second pass runs 3.6–6.0 s after play.
const secondPass = lit.filter((s) => s.at > 3900 && s.at < 5800)
assert.ok(
  secondPass.length > 5 && secondPass.every((s) => s.n > 0),
  'noteheads light during the second pass',
)
step('repeats: the repeated bars sound again and light the drawn notes')

// 12. Text above the staff (D.S. al Coda stacked over To Coda) is fully visible at the fit zoom.
await btn('Back to library').click()
await page
  .locator('input[type=file]')
  .setInputFiles(path.resolve('test/fixtures/ds-al-coda.musicxml'))
await page.getByText('D.S. al Coda', { exact: true }).click({ timeout: 30000 })
await playReady()
const above = await page.evaluate(() => {
  const area = document.querySelector('.score-area').getBoundingClientRect()
  const texts = [...document.querySelectorAll('g.dir, g.repeatMark')].map((d) =>
    d.getBoundingClientRect(),
  )
  const staff = document.querySelector('g.measure > g.staff').getBoundingClientRect()
  return {
    areaTop: area.top,
    areaBottom: area.bottom,
    textTop: Math.min(...texts.map((r) => r.top)),
    staffBottom: staff.bottom,
  }
})
assert.ok(
  above.textTop >= above.areaTop && above.staffBottom <= above.areaBottom,
  `D.S. al Coda and the staff fit the score area (${JSON.stringify(above)})`,
)
await shot('07-text-above-staff')
step('text above the staff is not cut off at the fit zoom')

assert.deepEqual(errors, [])
console.log('All smoke checks passed')
await browser.close()
