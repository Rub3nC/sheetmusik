// The Timeline is the single model that drives audio, score highlighting, keyboard lighting,
// and looping. Positions are in score quarter notes ("Q"), independent of tempo.
import type { RawScore } from './engine'

export const DEFAULT_QPM = 100

/** One audible note. Tied notes are merged into a single event. */
export interface NoteEvent {
  /**
   * Unique per sounding: the first notehead of the tie chain, with a `-rend<N>` suffix on repeat
   * passes. `drawnId(id)` gives the notehead in the score.
   */
  id: string
  midi: number
  label: string
  /** 1 = upper staff (right hand), 2 = lower staff (left hand). */
  staff: number
  onQ: number
  offQ: number
}

/** One notehead's visible span, used for score highlighting. Tied noteheads each have their own. */
export interface NoteheadSpan {
  id: string
  onQ: number
  offQ: number
}

/** Time signature: `count` beats of note value 1/`unit` (4/4, 6/8, ...). */
export interface Meter {
  count: number
  unit: number
}

export const DEFAULT_METER: Meter = { count: 4, unit: 4 }

export interface Bar {
  /** 0-based index into Timeline.bars (performance order: a repeated bar appears once per pass). */
  index: number
  /** Number displayed in the score (from the file), usually index + 1. */
  number: number
  /** The drawn measure (the same for every pass of a repeated bar). */
  measureId: string
  startQ: number
  endQ: number
  /** Time signature in force for this bar. */
  meter: Meter
}

export interface TempoPoint {
  atQ: number
  qpm: number
}

export interface Timeline {
  title: string
  notes: NoteEvent[]
  noteheads: NoteheadSpan[]
  bars: Bar[]
  tempos: TempoPoint[]
  hasExplicitTempo: boolean
  endQ: number
  /** Number of staves (distinct MEI staffDef n). Hand practice needs exactly 2. */
  staffCount: number
  /** Label for every notehead id (including tied continuations). */
  labels: Map<string, string>
}

const STEP_SEMITONES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const ACCIDENTAL: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' }

/** Letter name with accidental for a written step/octave sounding at `midi`, e.g. ('b', 4, 70) → 'B♭'. */
export function noteLabel(pname: string, oct: number, midi: number): string {
  const natural = 12 * (oct + 1) + STEP_SEMITONES[pname.toLowerCase()]
  const alter = midi - natural
  return pname.toUpperCase() + (ACCIDENTAL[alter] ?? '')
}

/** Map of note id → staff number, read from the MEI nesting measure > staff[n] > layer > note. */
export function staffByNoteId(mei: string): Map<string, number> {
  const map = new Map<string, number>()
  let staff = 1
  for (const m of mei.matchAll(/<(staff|note)\b([^>]*)>/g)) {
    if (m[1] === 'staff') {
      staff = Number(/\bn="(\d+)"/.exec(m[2])?.[1] ?? 1)
    } else {
      const id = /xml:id="([^"]+)"/.exec(m[2])?.[1]
      if (id) map.set(id, staff)
    }
  }
  return map
}

/** Map of tie start note id → end note id. */
export function tiesFromMei(mei: string): Map<string, string> {
  const ties = new Map<string, string>()
  for (const m of mei.matchAll(/<tie\b([^>]*)>/g)) {
    const start = /startid="#([^"]+)"/.exec(m[1])?.[1]
    const end = /endid="#([^"]+)"/.exec(m[1])?.[1]
    if (start && end) ties.set(start, end)
  }
  return ties
}

export function measureNumbers(mei: string): Map<string, number> {
  const map = new Map<string, number>()
  for (const m of mei.matchAll(/<measure\b([^>]*)>/g)) {
    const id = /xml:id="([^"]+)"/.exec(m[1])?.[1]
    const n = Number(/\bn="(\d+)"/.exec(m[1])?.[1])
    if (id && Number.isFinite(n)) map.set(id, n)
  }
  return map
}

/**
 * Map of measure id → time signature in force, from MEI meters in document order. A meter applies
 * from the next measure on: `<meterSig count unit>` or `meter.count`/`meter.unit` on a scoreDef/staffDef.
 */
export function metersByMeasureId(mei: string): Map<string, Meter> {
  const map = new Map<string, Meter>()
  let current = DEFAULT_METER
  for (const m of mei.matchAll(/<(measure|meterSig|scoreDef|staffDef)\b([^>]*)>/g)) {
    const attrs = m[2]
    if (m[1] === 'measure') {
      const id = /xml:id="([^"]+)"/.exec(attrs)?.[1]
      if (id) map.set(id, current)
      continue
    }
    const prefix = m[1] === 'meterSig' ? '' : 'meter\\.'
    const count = Number(new RegExp(`\\b${prefix}count="(\\d+)"`).exec(attrs)?.[1])
    const unit = Number(new RegExp(`\\b${prefix}unit="(\\d+)"`).exec(attrs)?.[1])
    if (count > 0 && unit > 0) current = { count, unit }
  }
  return map
}

/** Number of distinct staves defined in the MEI (`<staffDef n="…">`), at least 1. */
export function staffCount(mei: string): number {
  const ns = new Set([...mei.matchAll(/<staffDef\b[^>]*\bn="(\d+)"/g)].map((m) => m[1]))
  return Math.max(1, ns.size)
}

/**
 * Verovio expands repeats in the timemap: the 2nd, 3rd… pass through a bar uses copies of the drawn
 * ids with a `-rend<N>` suffix. `drawnId` maps such a copy back to the element in the SVG/MEI.
 */
const PASS_SUFFIX = /-rend\d+$/
export const drawnId = (id: string): string => id.replace(PASS_SUFFIX, '')
const passSuffix = (id: string): string => PASS_SUFFIX.exec(id)?.[0] ?? ''

export function buildTimeline(raw: RawScore): Timeline {
  const { timemap, mei } = raw
  const endQ = Math.max(...timemap.map((e) => e.qstamp))

  // Note on/off positions from the timemap, per pass (ids keep their `-rend<N>` suffix here).
  const onQ = new Map<string, number>()
  const offQ = new Map<string, number>()
  for (const e of timemap) {
    for (const id of e.on ?? []) onQ.set(id, e.qstamp)
    for (const id of e.off ?? []) offQ.set(id, e.qstamp)
  }

  const staffs = staffByNoteId(mei)
  const ties = tiesFromMei(mei)
  const tieStartOf = new Map([...ties].map(([start, end]) => [end, start]))
  const labels = new Map<string, string>()
  const noteheads: NoteheadSpan[] = []
  const rawById = new Map(raw.notes.map((n) => [n.id, n]))
  for (const n of raw.notes) labels.set(n.id, noteLabel(n.pname, n.oct, n.midi))

  const notes: NoteEvent[] = []
  for (const [played, on] of onQ) {
    const id = drawnId(played)
    const n = rawById.get(id)
    if (!n) continue
    const pass = passSuffix(played)
    noteheads.push({ id, onQ: on, offQ: offQ.get(played) ?? endQ })

    // Continuation of a tie: not re-attacked, unless its start isn't played in this pass
    // (a tie into a repeated section, second time round).
    const start = tieStartOf.get(id)
    if (start !== undefined && onQ.has(start + pass)) continue
    let last = id
    let lastPlayed = played
    const seen = new Set([last])
    while (ties.has(last)) {
      const next = ties.get(last)!
      if (seen.has(next) || rawById.get(next)?.midi !== n.midi) break
      const nextPlayed = [next + pass, next].find((p) => offQ.has(p))
      if (nextPlayed === undefined) break
      seen.add(next)
      last = next
      lastPlayed = nextPlayed
    }
    notes.push({
      id: played,
      midi: n.midi,
      label: labels.get(id)!,
      staff: staffs.get(id) ?? 1,
      onQ: on,
      offQ: offQ.get(lastPlayed) ?? endQ,
    })
  }
  notes.sort((a, b) => a.onQ - b.onQ || a.midi - b.midi)
  noteheads.sort((a, b) => a.onQ - b.onQ)

  // Bars from measure starts, in performance order: a repeated bar appears once per pass.
  const numbers = measureNumbers(mei)
  const meters = metersByMeasureId(mei)
  const starts = timemap.filter((e) => e.measureOn)
  const bars: Bar[] = starts.map((e, index) => {
    const measureId = drawnId(e.measureOn!)
    return {
      index,
      number: numbers.get(measureId) ?? index + 1,
      measureId,
      startQ: e.qstamp,
      endQ: starts[index + 1]?.qstamp ?? endQ,
      meter: meters.get(measureId) ?? DEFAULT_METER,
    }
  })

  // Tempo: Verovio reports 120 when the score has none; our default is 100.
  const hasExplicitTempo = /midi\.bpm="/.test(mei)
  const tempos: TempoPoint[] = []
  if (hasExplicitTempo) {
    for (const e of timemap) {
      if (e.tempo !== undefined && tempos.at(-1)?.qpm !== e.tempo)
        tempos.push({ atQ: e.qstamp, qpm: e.tempo })
    }
  }
  if (tempos.length === 0 || tempos[0].atQ > 0) tempos.unshift({ atQ: 0, qpm: DEFAULT_QPM })

  return {
    title: raw.title,
    notes,
    noteheads,
    bars,
    tempos,
    hasExplicitTempo,
    endQ,
    staffCount: staffCount(mei),
    labels,
  }
}
