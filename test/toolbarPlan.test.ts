import { describe, expect, test } from 'vitest'
import { planToolbar, type ToolbarItem } from '../src/ui/toolbarPlan'

// A bar like the real one: fixed items plus each overflow group.
const items: ToolbarItem[] = [
  { key: 'back', width: 44, group: null },
  { key: 'play', width: 44, group: null },
  { key: 'tempo', width: 150, group: null },
  { key: 'loop', width: 150, group: null },
  { key: 'return', width: 44, group: 'edit' },
  { key: 'names', width: 44, group: 'practice' },
  { key: 'metronome', width: 44, group: 'practice' },
  { key: 'zoom', width: 140, group: 'zoom' },
  { key: 'fullscreen', width: 44, group: 'fullscreen' },
  { key: 'title', width: 160, group: 'title' },
]
const GAP = 4
const MORE = 44
const fixed = 44 + 44 + 150 + 150
const sum = (keys: string[]) =>
  items.filter((i) => keys.includes(i.key)).reduce((a, i) => a + i.width, 0)
const plan = (available: number) => planToolbar({ available, gap: GAP, items, moreWidth: MORE })
const hidden = (available: number) => [...plan(available).hidden].sort()

describe('planToolbar', () => {
  test('everything fits: nothing hidden, no More button', () => {
    const p = plan(2000)
    expect(p.hidden.size).toBe(0)
    expect(p.showMore).toBe(false)
  })

  test('the flexible title only needs its minimum width', () => {
    const all = fixed + sum(['return', 'names', 'metronome', 'zoom', 'fullscreen']) + 80 + 9 * GAP
    expect(hidden(all)).toEqual([])
    expect(hidden(all - 1)).toEqual(['title'])
    expect(plan(all - 1).showMore).toBe(false) // hiding only the title needs no menu
  })

  test('groups leave in order: title, zoom, fullscreen, practice, edit', () => {
    // Without title, room for everything but zoom (+ More button).
    const noZoom = fixed + sum(['return', 'names', 'metronome', 'fullscreen']) + MORE + 8 * GAP
    expect(hidden(noZoom)).toEqual(['title', 'zoom'])
    expect(plan(noZoom).showMore).toBe(true)
    const noFull = fixed + sum(['return', 'names', 'metronome']) + MORE + 7 * GAP
    expect(hidden(noFull)).toEqual(['fullscreen', 'title', 'zoom'])
    const noPractice = fixed + sum(['return']) + MORE + 5 * GAP
    expect(hidden(noPractice)).toEqual(['fullscreen', 'practice', 'title', 'zoom'])
    const onlyFixed = fixed + MORE + 4 * GAP
    expect(hidden(onlyFixed)).toEqual(['edit', 'fullscreen', 'practice', 'title', 'zoom'])
  })

  test('the More button width is counted only when something is in the menu', () => {
    // Exactly enough for everything except the title, without a More button.
    const w = fixed + sum(['return', 'names', 'metronome', 'zoom', 'fullscreen']) + 8 * GAP
    expect(hidden(w)).toEqual(['title'])
    // One px less forces zoom out, and then the More button must fit as well.
    expect(hidden(w - 1)).toEqual(['title', 'zoom'])
  })

  test('back, play, tempo and loop are never hidden, even when nothing fits', () => {
    const p = plan(100)
    expect([...p.hidden].sort()).toEqual(['edit', 'fullscreen', 'practice', 'title', 'zoom'])
    expect(p.showMore).toBe(true)
  })

  describe('compact stage (portrait)', () => {
    // The loop item: button (110) + switch item (40, group compact); icon-only button is 44.
    const withLoop: ToolbarItem[] = [
      ...items.filter((i) => i.key !== 'loop'),
      { key: 'loop', width: 110, group: null, compact: 44 },
      { key: 'loopSwitch', width: 40, group: 'compact' },
    ]
    const run = (available: number) =>
      planToolbar({ available, gap: GAP, items: withLoop, moreWidth: MORE })
    const kept = 44 + 44 + 150 // back, play, tempo

    test('used only after every other group has left', () => {
      const justFits = kept + 110 + 40 + MORE + 5 * GAP
      expect([...run(justFits).hidden].sort()).toEqual([
        'edit',
        'fullscreen',
        'practice',
        'title',
        'zoom',
      ])
      expect(run(justFits - 1).hidden.has('compact')).toBe(true)
    })

    test('369 px portrait fits with the icon-only loop button', () => {
      const available = 369 - 12 // bar padding
      const p = run(available)
      expect(p.hidden.has('compact')).toBe(true)
      const used = kept + 44 + MORE + 4 * GAP
      expect(used).toBeLessThanOrEqual(available)
    })
  })

  test('a wider loop label pushes the next group out', () => {
    const w = fixed + sum(['return', 'names', 'metronome', 'zoom', 'fullscreen']) + 8 * GAP
    const wide = items.map((i) => (i.key === 'loop' ? { ...i, width: i.width + 20 } : i))
    const p = planToolbar({ available: w, gap: GAP, items: wide, moreWidth: MORE })
    expect([...p.hidden].sort()).toEqual(['title', 'zoom'])
  })
})
