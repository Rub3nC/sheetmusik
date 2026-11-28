import { describe, expect, test } from 'vitest'
import {
  clampTempoPct,
  countInTiming,
  nextHand,
  silentStaff,
  displayedBpm,
  loopQ,
  playFromQ,
  returnPositionQ,
} from '../src/audio/playbackLogic'
import type { Timeline } from '../src/score/timeline'

const t = {
  bars: [
    { index: 0, number: 1, measureId: 'a', startQ: 0, endQ: 4 },
    { index: 1, number: 2, measureId: 'b', startQ: 4, endQ: 7.5 },
    { index: 2, number: 3, measureId: 'c', startQ: 7.5, endQ: 10.5 },
    { index: 3, number: 4, measureId: 'd', startQ: 10.5, endQ: 14.5 },
  ],
  endQ: 14.5,
} as Timeline

describe('tempo', () => {
  test('clamps to 25–200% in 5% steps', () => {
    expect(clampTempoPct(20)).toBe(25)
    expect(clampTempoPct(205)).toBe(200)
    expect(clampTempoPct(63)).toBe(65)
    expect(clampTempoPct(100)).toBe(100)
  })

  test('displayed bpm is score tempo × percentage', () => {
    expect(displayedBpm(100, 60)).toBe(60)
    expect(displayedBpm(80, 150)).toBe(120)
  })
})

describe('return to start', () => {
  const loop = { startBar: 1, endBar: 2 }
  test('loop start wins when looping is on', () => {
    expect(returnPositionQ(t, loop, true, 3)).toBe(4)
  })
  test('then the selected start bar', () => {
    expect(returnPositionQ(t, loop, false, 3)).toBe(10.5)
  })
  test('otherwise bar 1', () => {
    expect(returnPositionQ(t, null, false, null)).toBe(0)
  })
})

describe('play position', () => {
  test('loop range covers full bars including 7/8 and 6/8', () => {
    expect(loopQ(t, { startBar: 1, endBar: 2 })).toEqual([4, 10.5])
    expect(loopQ(t, { startBar: 2, endBar: 2 })).toEqual([7.5, 10.5])
  })
  test('starts at the loop start when outside the loop', () => {
    expect(playFromQ(t, 0, { startBar: 1, endBar: 2 }, true)).toBe(4)
    expect(playFromQ(t, 12, { startBar: 1, endBar: 2 }, true)).toBe(4)
  })
  test('a fresh start with looping on begins at the loop start, even from inside the loop', () => {
    expect(playFromQ(t, 7.5, { startBar: 1, endBar: 2 }, true)).toBe(4)
  })
  test('resumes in place inside the loop or without a loop', () => {
    expect(playFromQ(t, 5, { startBar: 1, endBar: 2 }, true, true)).toBe(5)
    expect(playFromQ(t, 12, { startBar: 1, endBar: 2 }, false)).toBe(12)
  })
  test('restarts from bar 1 at the end of the piece', () => {
    expect(playFromQ(t, 14.5, null, false)).toBe(0)
  })
})

describe('countInTiming', () => {
  test('4/4 at 100 qpm, 100%: clicks 0.6 s apart and music 0.6 s after the fourth', () => {
    const c = countInTiming(10, 4, 1, 100, 1)
    expect(c.beatSec).toBeCloseTo(0.6)
    c.clicks.forEach((t, i) => expect(t).toBeCloseTo(10 + i * 0.6))
    expect(c.clicks).toHaveLength(4)
    expect(c.start).toBeCloseTo(12.4)
    expect(c.start - c.clicks[3]).toBeCloseTo(0.6)
  })

  test('50% tempo doubles the spacing and the length', () => {
    const c = countInTiming(0, 4, 1, 100, 0.5)
    expect(c.beatSec).toBeCloseTo(1.2)
    expect(c.start).toBeCloseTo(4.8)
  })

  test('7/8 counts seven eighth notes', () => {
    const c = countInTiming(0, 7, 0.5, 120, 1)
    expect(c.clicks).toHaveLength(7)
    expect(c.beatSec).toBeCloseTo(0.25)
    expect(c.start).toBeCloseTo(1.75)
  })
})

describe('hand practice', () => {
  test('the practised hand is silent on two-staff scores', () => {
    expect(silentStaff('right', 2)).toBe(1)
    expect(silentStaff('left', 2)).toBe(2)
    expect(silentStaff('both', 2)).toBeNull()
  })

  test('scores without exactly two staves always play everything', () => {
    for (const n of [1, 3, 4]) {
      expect(silentStaff('right', n)).toBeNull()
      expect(silentStaff('left', n)).toBeNull()
    }
  })

  test('tapping cycles both → right → left → both', () => {
    expect(nextHand('both')).toBe('right')
    expect(nextHand('right')).toBe('left')
    expect(nextHand('left')).toBe('both')
  })
})
