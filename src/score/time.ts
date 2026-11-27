// Pure conversions between score position (quarter notes, "Q"), ticks, and seconds.
import type { Bar, NoteheadSpan, TempoPoint } from './timeline'

/** Pulses per quarter note, matching Tone.js's Transport default. */
export const PPQ = 192

export const qToTicks = (q: number): number => Math.round(q * PPQ)
export const ticksToQ = (ticks: number): number => ticks / PPQ

/** Score tempo (quarter notes per minute) in effect at position q. */
export function tempoAt(tempos: TempoPoint[], q: number): number {
  let qpm = tempos[0]?.qpm ?? 100
  for (const t of tempos) {
    if (t.atQ <= q) qpm = t.qpm
    else break
  }
  return qpm
}

/** Seconds from the start of the score to position q, at `factor` × score tempo. */
export function qToSeconds(tempos: TempoPoint[], q: number, factor = 1): number {
  let seconds = 0
  for (let i = 0; i < tempos.length; i++) {
    const start = tempos[i].atQ
    if (start >= q) break
    const end = Math.min(q, tempos[i + 1]?.atQ ?? Infinity)
    seconds += ((end - start) * 60) / tempos[i].qpm
  }
  return seconds / factor
}

/** Inverse of qToSeconds. */
export function secondsToQ(tempos: TempoPoint[], seconds: number, factor = 1): number {
  let remaining = seconds * factor
  for (let i = 0; i < tempos.length; i++) {
    const start = tempos[i].atQ
    const next = tempos[i + 1]?.atQ ?? Infinity
    const segSeconds = ((next - start) * 60) / tempos[i].qpm
    if (remaining <= segSeconds) return start + (remaining * tempos[i].qpm) / 60
    remaining -= segSeconds
  }
  return tempos.at(-1)?.atQ ?? 0
}

/** Range [startQ, endQ) covering bars startIndex..endIndex inclusive. */
export function barRangeQ(bars: Bar[], startIndex: number, endIndex: number): [number, number] {
  const a = Math.min(startIndex, endIndex)
  const b = Math.max(startIndex, endIndex)
  return [bars[a].startQ, bars[b].endQ]
}

/** Index of the bar containing q (last bar if q is at or past the end). */
export function barIndexAt(bars: Bar[], q: number): number {
  let lo = 0
  let hi = bars.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (bars[mid].startQ <= q) lo = mid
    else hi = mid - 1
  }
  return lo
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

/**
 * Fast lookup of the spans sounding at a position. Spans must be sorted by onQ.
 * A span is active when onQ <= q < offQ.
 */
export class ActiveIndex<T extends Pick<NoteheadSpan, 'onQ' | 'offQ'>> {
  private readonly spans: T[]
  private readonly maxDuration: number
  constructor(spans: T[]) {
    this.spans = spans
    this.maxDuration = spans.reduce((m, s) => Math.max(m, s.offQ - s.onQ), 0)
  }

  at(q: number): T[] {
    const { spans } = this
    // Last span with onQ <= q.
    let lo = 0
    let hi = spans.length - 1
    let idx = -1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (spans[mid].onQ <= q) {
        idx = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    const out: T[] = []
    for (let i = idx; i >= 0 && spans[i].onQ > q - this.maxDuration - 1e-9; i--) {
      if (q < spans[i].offQ) out.push(spans[i])
    }
    return out.reverse()
  }
}
