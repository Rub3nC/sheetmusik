// Beat positions derived from time signatures (pure, no audio), for the metronome and count-in.
import { barIndexAt } from './time'
import type { Bar, Meter, Timeline } from './timeline'

export interface Beat {
  /** Position in quarter notes. */
  q: number
  /** Beat 1 of a full bar. */
  downbeat: boolean
}

const EPS = 1e-6

/** Length of one beat in quarter notes: 4/4 → 1, 6/8 → 0.5, 2/2 → 2. */
export const beatLengthQ = (meter: Meter): number => 4 / meter.unit

/**
 * The beats of a bar. Beats start at the bar start, one every beat length, and the first is the
 * downbeat. A first bar shorter than its meter is a pickup: its beats are aligned to the bar's end,
 * since it holds the last beats of a bar, and none of them is a downbeat. A later short bar is
 * aligned to its start.
 */
export function beatsOf(bar: Bar, isFirst: boolean): Beat[] {
  const len = beatLengthQ(bar.meter)
  const full = bar.meter.count * len
  const beats: Beat[] = []
  if (isFirst && bar.endQ - bar.startQ < full - EPS) {
    for (let q = bar.endQ - len; q >= bar.startQ - EPS; q -= len)
      beats.unshift({ q, downbeat: false })
    return beats
  }
  for (let k = 0, q = bar.startQ; q < bar.endQ - EPS; k++, q = bar.startQ + k * len)
    beats.push({ q, downbeat: k === 0 })
  return beats
}

/** Every beat of the score, in order. */
export function allBeats(t: Timeline): Beat[] {
  return t.bars.flatMap((b) => beatsOf(b, b.index === 0))
}

export interface CountIn {
  /** Number of clicks: the beats per bar of the start bar. */
  count: number
  /** Length of one click's beat, in quarter notes. */
  beatQ: number
}

/** The count-in for a start position: one full bar in the meter of the bar containing `q`. */
export function countIn(t: Timeline, q: number): CountIn {
  const meter = t.bars.length ? t.bars[barIndexAt(t.bars, q)].meter : { count: 4, unit: 4 }
  return { count: meter.count, beatQ: beatLengthQ(meter) }
}
