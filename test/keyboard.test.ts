// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import {
  DEFAULT_WHITES,
  keyX,
  MIN_WHITES,
  planView,
  spanFor,
  TOTAL_WHITES,
} from '../src/keyboard/layout'
import { KeyboardView } from '../src/keyboard/keyboardView'

describe('layout', () => {
  test('88 keys, 52 white', () => {
    expect(TOTAL_WHITES).toBe(52)
    expect(keyX(21)).toBe(0) // A0
    expect(keyX(60)).toBe(23) // C4
  })

  test('keeps the view when needed keys are already visible (no jitter)', () => {
    const view = { lo: 16, hi: 38 }
    expect(planView(view, spanFor(60, 67))).toBe(view)
  })

  test('shifts when a note is outside the view', () => {
    const next = planView({ lo: 16, hi: 38 }, spanFor(84, 88))
    expect(next.hi).toBeGreaterThanOrEqual(spanFor(84, 88).hi)
    expect(next.hi - next.lo).toBe(DEFAULT_WHITES)
  })

  test('zooms out for wide spans and never shows fewer than two octaves', () => {
    const wide = planView({ lo: 16, hi: 38 }, spanFor(31, 91)) // G1..G6
    expect(wide.lo).toBeLessThanOrEqual(spanFor(31, 91).lo)
    expect(wide.hi).toBeGreaterThanOrEqual(spanFor(31, 91).hi)
    expect(
      planView({ lo: 0, hi: 52 }, spanFor(60, 62)).hi -
        planView({ lo: 0, hi: 52 }, spanFor(60, 62)).lo,
    ).toBeGreaterThanOrEqual(MIN_WHITES)
  })
})

describe('KeyboardView', () => {
  const make = () => new KeyboardView(document.createElement('div'))
  const key = (kb: KeyboardView, midi: number) => kb.svg.querySelector(`rect[data-midi="${midi}"]`)!

  test('lights keys by hand and clears them', () => {
    const kb = make()
    kb.setSounding([
      { id: 'r', midi: 76, staff: 1, label: 'E' },
      { id: 'l', midi: 43, staff: 2, label: 'G' },
    ])
    expect(key(kb, 76).classList.contains('lit')).toBe(true)
    expect(key(kb, 76).classList.contains('rh')).toBe(true)
    expect(key(kb, 43).classList.contains('lh')).toBe(true)
    kb.setSounding([])
    expect(key(kb, 76).classList.contains('lit')).toBe(false)
  })

  test('guide notes (hand practice) are outlined, not lit', () => {
    const kb = make()
    kb.setSounding(
      [{ id: 'l', midi: 43, staff: 2, label: 'G' }],
      [{ id: 'r', midi: 76, staff: 1, label: 'E' }],
    )
    const guideKey = key(kb, 76).classList
    expect(guideKey.contains('guide')).toBe(true)
    expect(guideKey.contains('rh')).toBe(true)
    expect(guideKey.contains('lit')).toBe(false)
    expect(key(kb, 43).classList.contains('lit')).toBe(true)
    expect(key(kb, 43).classList.contains('guide')).toBe(false)
  })

  test('a key that is both sounding and a guide shows as sounding', () => {
    const kb = make()
    kb.setSounding(
      [{ id: 'l', midi: 60, staff: 2, label: 'C' }],
      [{ id: 'r', midi: 60, staff: 1, label: 'C' }],
    )
    const cls = key(kb, 60).classList
    expect(cls.contains('lit')).toBe(true)
    expect(cls.contains('lh')).toBe(true)
    expect(cls.contains('guide')).toBe(false)
  })

  test('an empty guide clears the outlines', () => {
    const kb = make()
    kb.setSounding([], [{ id: 'r', midi: 76, staff: 1, label: 'E' }])
    expect(key(kb, 76).classList.contains('guide')).toBe(true)
    kb.setSounding([], [])
    expect(key(kb, 76).classList.contains('guide')).toBe(false)
    expect(key(kb, 76).classList.contains('rh')).toBe(false)
  })

  test('both hands on one key shows both', () => {
    const kb = make()
    kb.setSounding([
      { id: 'a', midi: 60, staff: 1, label: 'C' },
      { id: 'b', midi: 60, staff: 2, label: 'C' },
    ])
    expect(key(kb, 60).classList.contains('both')).toBe(true)
  })

  test('repeated note re-triggers instead of one continuous highlight', () => {
    const kb = make()
    kb.setSounding([{ id: 'n1', midi: 62, staff: 1, label: 'D' }])
    kb.setSounding([{ id: 'n1', midi: 62, staff: 1, label: 'D' }]) // same note still sounding
    kb.setSounding([{ id: 'n2', midi: 62, staff: 1, label: 'D' }]) // next note, same pitch, back to back
    expect(kb.attacksOn(62)).toBe(2)
  })

  test('lit key shows its note name; C keys are labelled with octave', () => {
    const kb = make()
    kb.setSounding([{ id: 'x', midi: 58, staff: 2, label: 'B♭' }])
    const names = [...kb.svg.querySelectorAll('text.key-name')]
      .map((t) => t.textContent)
      .filter(Boolean)
    expect(names).toEqual(['B♭'])
    expect([...kb.svg.querySelectorAll('text.key-octave')].map((t) => t.textContent)).toContain(
      'C4',
    )
  })
})
