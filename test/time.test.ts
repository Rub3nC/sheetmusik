import { describe, expect, test } from 'vitest'
import {
  ActiveIndex,
  barIndexAt,
  barRangeQ,
  PPQ,
  qToSeconds,
  qToTicks,
  secondsToQ,
  tempoAt,
  ticksToQ,
} from '../src/score/time'
import type { Bar } from '../src/score/timeline'

const tempos = [
  { atQ: 0, qpm: 60 },
  { atQ: 4, qpm: 120 },
]
const bars: Bar[] = [
  { index: 0, number: 1, measureId: 'a', startQ: 0, endQ: 4, meter: { count: 4, unit: 4 } },
  { index: 1, number: 2, measureId: 'b', startQ: 4, endQ: 7.5, meter: { count: 7, unit: 8 } }, // 7/8
  { index: 2, number: 3, measureId: 'c', startQ: 7.5, endQ: 10.5, meter: { count: 6, unit: 8 } }, // 6/8
]

describe('ticks', () => {
  test('quarter notes ↔ ticks', () => {
    expect(qToTicks(1)).toBe(PPQ)
    expect(qToTicks(3.5)).toBe(3.5 * PPQ)
    expect(ticksToQ(qToTicks(7.5))).toBe(7.5)
  })
})

describe('tempo map', () => {
  test('tempoAt picks the tempo in effect', () => {
    expect(tempoAt(tempos, 0)).toBe(60)
    expect(tempoAt(tempos, 3.99)).toBe(60)
    expect(tempoAt(tempos, 4)).toBe(120)
    expect(tempoAt(tempos, 100)).toBe(120)
  })

  test('qToSeconds integrates across a tempo change', () => {
    expect(qToSeconds(tempos, 4)).toBe(4) // 4 beats at 60
    expect(qToSeconds(tempos, 6)).toBe(5) // + 2 beats at 120
  })

  test('tempo factor scales time', () => {
    expect(qToSeconds(tempos, 4, 0.5)).toBe(8)
    expect(qToSeconds(tempos, 6, 2)).toBe(2.5)
  })

  test('secondsToQ is the inverse', () => {
    for (const q of [0, 1.25, 4, 5.5, 9]) {
      for (const f of [0.25, 1, 1.75]) {
        expect(secondsToQ(tempos, qToSeconds(tempos, q, f), f)).toBeCloseTo(q, 9)
      }
    }
  })
})

describe('bars', () => {
  test('loop range across 7/8 → 6/8 covers full bar lengths', () => {
    expect(barRangeQ(bars, 1, 2)).toEqual([4, 10.5])
  })

  test('single-bar loop and reversed selection', () => {
    expect(barRangeQ(bars, 1, 1)).toEqual([4, 7.5])
    expect(barRangeQ(bars, 2, 0)).toEqual([0, 10.5])
  })

  test('barIndexAt finds the containing bar', () => {
    expect(barIndexAt(bars, 0)).toBe(0)
    expect(barIndexAt(bars, 7.49)).toBe(1)
    expect(barIndexAt(bars, 7.5)).toBe(2)
    expect(barIndexAt(bars, 99)).toBe(2)
  })
})

describe('ActiveIndex', () => {
  const spans = [
    { id: 'long', onQ: 0, offQ: 4 },
    { id: 'a', onQ: 1, offQ: 2 },
    { id: 'b', onQ: 2, offQ: 3 },
    { id: 'chord1', onQ: 3, offQ: 3.5 },
    { id: 'chord2', onQ: 3, offQ: 3.5 },
  ]
  const idx = new ActiveIndex(spans)
  const ids = (q: number) => idx.at(q).map((s) => s.id)

  test('finds overlapping spans including long ones', () => {
    expect(ids(0)).toEqual(['long'])
    expect(ids(1.5)).toEqual(['long', 'a'])
    expect(ids(3.2)).toEqual(['long', 'chord1', 'chord2'])
  })

  test('end is exclusive, so repeated boundaries never overlap', () => {
    expect(ids(2)).toEqual(['long', 'b'])
    expect(ids(4)).toEqual([])
  })

  test('before start and after end', () => {
    expect(ids(-1)).toEqual([])
    expect(ids(10)).toEqual([])
  })
})
