// @vitest-environment jsdom
import { beforeAll, describe, expect, test } from 'vitest'
import { ScoreDisplay } from '../src/score/scoreDisplay'
import { buildTimeline, type Timeline } from '../src/score/timeline'
import type { RawScore } from '../src/score/engine'
import { loadFixture } from './helpers/verovio'

let raw: RawScore
let timeline: Timeline
beforeAll(async () => {
  raw = await loadFixture('marriage-damour-1-4.musicxml')
  timeline = buildTimeline(raw)
})

const mount = () => {
  const scroller = document.createElement('div')
  document.body.append(scroller)
  return { scroller, display: new ScoreDisplay(scroller, raw.svg, timeline) }
}

describe('ScoreDisplay', () => {
  test('adds a letter-name label beside every notehead', () => {
    const { scroller } = mount()
    const labels = [...scroller.querySelectorAll('g.note > text.note-name')]
    expect(labels).toHaveLength(67)
    // Bass bar 1 is G D B♭ D B♭ D B♭ D: notes on the B line read B♭.
    expect(labels.map((l) => l.textContent)).toContain('B♭')
    const firstBass = timeline.notes.find((n) => n.staff === 2)!
    expect(scroller.querySelector(`[id="${firstBass.id}"] > text.note-name`)?.textContent).toBe('G')
  })

  test('names toggle flips a class without re-rendering the SVG', () => {
    const { scroller, display } = mount()
    const svg = scroller.querySelector('svg')
    display.setNamesVisible(true)
    expect(scroller.querySelector('.score-content')?.classList.contains('show-names')).toBe(true)
    display.setNamesVisible(false)
    expect(scroller.querySelector('.score-content')?.classList.contains('show-names')).toBe(false)
    expect(scroller.querySelector('svg')).toBe(svg)
  })

  test('setActive highlights exactly the given noteheads', () => {
    const { scroller, display } = mount()
    const [a, b, c] = timeline.noteheads.map((h) => h.id)
    const active = () => [...scroller.querySelectorAll('g.note.active')].map((e) => e.id).sort()
    display.setActive([a, b])
    expect(active()).toEqual([a, b].sort())
    display.setActive([b, c])
    expect(active()).toEqual([b, c].sort())
    display.setActive([])
    expect(active()).toEqual([])
  })
})

test('chord labels share a column right of the chord and do not overlap', async () => {
  const chordRaw = await loadFixture('chords.musicxml')
  const scroller = document.createElement('div')
  new ScoreDisplay(scroller, chordRaw.svg, buildTimeline(chordRaw))
  expect(scroller.querySelectorAll('g.chord')).toHaveLength(2)
  for (const chord of scroller.querySelectorAll('g.chord')) {
    const texts = [...chord.querySelectorAll('text.note-name')]
    const heads = [...chord.querySelectorAll('g.notehead use')].map((u) =>
      Number(/translate\(([-\d.]+)/.exec(u.getAttribute('transform')!)![1]),
    )
    expect(texts.length).toBe(3)
    const xs = new Set(texts.map((t) => t.getAttribute('x')))
    expect(xs.size).toBe(1)
    expect(Number([...xs][0])).toBeGreaterThan(Math.max(...heads))
    const ys = texts.map((t) => Number(t.getAttribute('y'))).sort((a, b) => a - b)
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(150)
  }
  expect([...scroller.querySelectorAll('text.note-name')].map((t) => t.textContent).sort()).toEqual(
    ['A', 'C', 'C', 'D', 'E', 'F'],
  )
})
