import { describe, expect, test } from 'vitest'
import { allBeats, beatsOf, countIn } from '../src/score/beats'
import { buildTimeline, type Bar, type Timeline } from '../src/score/timeline'
import { loadFixture } from './helpers/verovio'

const bar = (startQ: number, endQ: number, count: number, unit: number, index = 1): Bar => ({
  index,
  number: index + 1,
  measureId: `m${index}`,
  startQ,
  endQ,
  meter: { count, unit },
})
const qs = (b: Bar, first = false) => beatsOf(b, first).map((x) => x.q)
const downs = (b: Bar, first = false) => beatsOf(b, first).map((x) => x.downbeat)

describe('beatsOf', () => {
  test.each([
    ['4/4', bar(0, 4, 4, 4), [0, 1, 2, 3]],
    ['3/4', bar(4, 7, 3, 4), [4, 5, 6]],
    ['2/2', bar(0, 4, 2, 2), [0, 2]],
    ['6/8', bar(2, 5, 6, 8), [2, 2.5, 3, 3.5, 4, 4.5]],
    ['7/8', bar(7, 10.5, 7, 8), [7, 7.5, 8, 8.5, 9, 9.5, 10]],
  ])('%s beats', (_name, b, expected) => {
    expect(qs(b)).toEqual(expected)
  })

  test('only beat 1 of a full bar is the downbeat', () => {
    expect(downs(bar(0, 3, 3, 4))).toEqual([true, false, false])
    expect(downs(bar(0, 4, 4, 4, 0), true)).toEqual([true, false, false, false])
  })

  test('a one-beat pickup in 4/4 falls on beat 4 and is not a downbeat', () => {
    const pickup = bar(0, 1, 4, 4, 0)
    expect(qs(pickup, true)).toEqual([0])
    expect(downs(pickup, true)).toEqual([false])
  })

  test('a two-beat pickup in 3/4 is aligned to the bar end', () => {
    const pickup = bar(0, 2, 3, 4, 0)
    expect(qs(pickup, true)).toEqual([0, 1])
    expect(downs(pickup, true)).toEqual([false, false])
  })

  test('an eighth-note pickup in 4/4 has no beat of its own', () => {
    expect(qs(bar(0, 0.5, 4, 4, 0), true)).toEqual([])
  })

  test('a short later bar is aligned to its start', () => {
    const b = bar(8, 10, 4, 4)
    expect(qs(b)).toEqual([8, 9])
    expect(downs(b)).toEqual([true, false])
  })
})

describe('allBeats on fixtures', () => {
  const timeline = async (name: string) => buildTimeline(await loadFixture(name))

  test('reference piece: 4 + 4 + 3 + 7 beats', async () => {
    const t = await timeline('marriage-damour-1-4.musicxml')
    const beats = allBeats(t)
    expect(beats).toHaveLength(18)
    expect(beats.filter((b) => b.downbeat).map((b) => b.q)).toEqual([0, 4, 8, 11])
  })

  test('pickup piece: pickup beat, then downbeat at bar 1', async () => {
    const beats = allBeats(await timeline('pickup.musicxml'))
    expect(beats.slice(0, 3)).toEqual([
      { q: 0, downbeat: false },
      { q: 1, downbeat: true },
      { q: 2, downbeat: false },
    ])
  })
})

describe('countIn', () => {
  const t = {
    bars: [bar(0, 1, 4, 4, 0), bar(1, 5, 4, 4, 1), bar(5, 8, 3, 4, 2), bar(8, 11.5, 7, 8, 3)],
  } as Timeline

  test('one bar in the meter of the bar containing the start position', () => {
    expect(countIn(t, 1)).toEqual({ count: 4, beatQ: 1 })
    expect(countIn(t, 6.5)).toEqual({ count: 3, beatQ: 1 }) // mid-bar
    expect(countIn(t, 8)).toEqual({ count: 7, beatQ: 0.5 })
  })

  test('a pickup still gets a full bar of clicks', () => {
    expect(countIn(t, 0)).toEqual({ count: 4, beatQ: 1 })
  })
})
