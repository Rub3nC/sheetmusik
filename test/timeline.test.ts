import { describe, expect, test } from 'vitest'
import { buildTimeline, metersByMeasureId, noteLabel, type Timeline } from '../src/score/timeline'
import { loadFixture } from './helpers/verovio'

const timeline = async (name: string): Promise<Timeline> => buildTimeline(await loadFixture(name))
const labelsInOrder = (t: Timeline) => t.notes.map((n) => n.label)

describe('noteLabel', () => {
  test('spells from written step and sounding pitch', () => {
    expect(noteLabel('g', 4, 67)).toBe('G')
    expect(noteLabel('b', 4, 70)).toBe('B♭')
    expect(noteLabel('f', 4, 66)).toBe('F♯')
    expect(noteLabel('c', 4, 59)).toBe('C♭')
    expect(noteLabel('b', 3, 60)).toBe('B♯')
  })
})

describe('labels respect key signature and accidentals', () => {
  test('B♭ major: key-signature flat, natural sign, carried sharp', async () => {
    const t = await timeline('keysig-accidentals.musicxml')
    expect(labelsInOrder(t)).toEqual(['B♭', 'B', 'E♭', 'F', 'F♯', 'F♯', 'G', 'A', 'B♭', 'F', 'B♭'])
  })

  test('reference piece bar 3 reads E♭ and bass B♭', async () => {
    const t = await timeline('marriage-damour-1-4.musicxml')
    const bar3 = t.bars[2]
    const rh = t.notes.filter((n) => n.staff === 1 && n.onQ >= bar3.startQ && n.onQ < bar3.endQ)
    expect(rh.map((n) => n.label)).toEqual(['F', 'E♭', 'E♭', 'D', 'E♭', 'F', 'E♭'])
    const bar1Bass = t.notes.filter((n) => n.staff === 2 && n.onQ < t.bars[0].endQ)
    expect(bar1Bass.map((n) => n.label)).toEqual(['G', 'D', 'B♭', 'D', 'B♭', 'D', 'B♭', 'D'])
  })
})

describe('bars', () => {
  test('bar lengths follow meter changes 4/4 → 7/8 → 12/8', async () => {
    const t = await timeline('meter-changes.musicxml')
    expect(t.bars.map((b) => [b.number, b.startQ, b.endQ])).toEqual([
      [1, 0, 4],
      [2, 4, 7.5],
      [3, 7.5, 13.5],
    ])
    expect(t.endQ).toBe(13.5)
  })

  test('reference piece: 4/4, 4/4, 3/4, 7/8', async () => {
    const t = await timeline('marriage-damour-1-4.musicxml')
    expect(t.bars.map((b) => b.endQ - b.startQ)).toEqual([4, 4, 3, 3.5])
  })
})

describe('staffCount', () => {
  test.each([
    ['marriage-damour-1-4.musicxml', 2],
    ['meter-changes.musicxml', 2],
    ['untitled.musicxml', 1],
    ['pickup.musicxml', 1],
    ['no-meter.musicxml', 1],
  ])('%s has %i staves', async (name, n) => {
    expect((await timeline(name)).staffCount).toBe(n)
  })
})

describe('meters', () => {
  const meters = (t: Timeline) => t.bars.map((b) => `${b.meter.count}/${b.meter.unit}`)

  test('every bar carries the time signature in force: 4/4 → 7/8 → 12/8', async () => {
    expect(meters(await timeline('meter-changes.musicxml'))).toEqual(['4/4', '7/8', '12/8'])
  })

  test('reference piece: 4/4, 4/4, 3/4, 7/8', async () => {
    expect(meters(await timeline('marriage-damour-1-4.musicxml'))).toEqual([
      '4/4',
      '4/4',
      '3/4',
      '7/8',
    ])
  })

  test('pickup bar is one beat long, then full 4/4 bars', async () => {
    const t = await timeline('pickup.musicxml')
    expect(t.bars.map((b) => [b.number, b.endQ - b.startQ])).toEqual([
      [0, 1],
      [1, 4],
      [2, 4],
    ])
    expect(meters(t)).toEqual(['4/4', '4/4', '4/4'])
  })

  test('no time signature defaults to 4/4', async () => {
    expect(meters(await timeline('no-meter.musicxml'))).toEqual(['4/4', '4/4'])
  })

  test('meter attributes on scoreDef are read too', () => {
    const mei =
      '<scoreDef meter.count="3" meter.unit="4"><staffGrp/></scoreDef>' +
      '<measure xml:id="a" n="1"></measure>' +
      '<scoreDef meter.count="6" meter.unit="8"/><measure xml:id="b" n="2"></measure>'
    expect([...metersByMeasureId(mei)]).toEqual([
      ['a', { count: 3, unit: 4 }],
      ['b', { count: 6, unit: 8 }],
    ])
  })
})

describe('staves', () => {
  test('notes are assigned to upper and lower staff', async () => {
    const t = await timeline('meter-changes.musicxml')
    expect(t.notes.filter((n) => n.staff === 1)).toHaveLength(4 + 7 + 4)
    expect(t.notes.filter((n) => n.staff === 2)).toHaveLength(1 + 7 + 4)
    expect(t.notes.find((n) => n.onQ === 0 && n.staff === 2)?.label).toBe('C')
  })
})

describe('ties', () => {
  test('tied notes merge into one event with the combined duration', async () => {
    const t = await timeline('ties.musicxml')
    expect(t.notes.map((n) => [n.label, n.onQ, n.offQ])).toEqual([
      ['C', 0, 3],
      ['D', 3, 4],
      ['E', 4, 10], // whole note tied across the barline to a half note
    ])
    // Every notehead keeps its own span for highlighting.
    expect(t.noteheads).toHaveLength(5)
  })

  test('reference piece bar 3 tie merges E♭5 quarter + eighth', async () => {
    const t = await timeline('marriage-damour-1-4.musicxml')
    const tied = t.notes.find((n) => n.staff === 1 && n.onQ === 9.5)!
    expect(tied.label).toBe('E♭')
    expect(tied.offQ).toBe(11)
  })
})

describe('tempo', () => {
  test('explicit tempo marking and change', async () => {
    const t = await timeline('tempo-change.musicxml')
    expect(t.hasExplicitTempo).toBe(true)
    expect(t.tempos).toEqual([
      { atQ: 0, qpm: 80 },
      { atQ: 4, qpm: 120 },
    ])
  })

  test('no tempo marking defaults to 100 qpm', async () => {
    const t = await timeline('meter-changes.musicxml')
    expect(t.hasExplicitTempo).toBe(false)
    expect(t.tempos).toEqual([{ atQ: 0, qpm: 100 }])
  })
})

describe('repeats', () => {
  // Bars 1 | :2 3: | 4 in 2/4, played 1 2 3 2 3 4. Bar 1's D is tied into bar 2.
  test('repeated bars are played again, in performance order', async () => {
    const t = await timeline('repeat.musicxml')
    expect(t.bars.map((b) => [b.number, b.startQ, b.endQ])).toEqual([
      [1, 0, 2],
      [2, 2, 4],
      [3, 4, 6],
      [2, 6, 8],
      [3, 8, 10],
      [4, 10, 12],
    ])
    expect(t.notes.map((n) => [n.label, n.onQ, n.offQ])).toEqual([
      ['C', 0, 1],
      ['D', 1, 3], // tied into bar 2
      ['F', 3, 4],
      ['G', 4, 5],
      ['A', 5, 6],
      ['D', 6, 7], // second time the tie's start is not replayed: a fresh attack
      ['F', 7, 8],
      ['G', 8, 9],
      ['A', 9, 10],
      ['B', 10, 12],
    ])
  })

  test('the second pass points back at the drawn bars and noteheads', async () => {
    const raw = await loadFixture('repeat.musicxml')
    const t = buildTimeline(raw)
    const drawn = new Set([...raw.svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))
    for (const b of t.bars) expect(drawn.has(b.measureId)).toBe(true)
    for (const h of t.noteheads) expect(drawn.has(h.id)).toBe(true)
    expect(t.bars[3].measureId).toBe(t.bars[1].measureId)
    // Bar 2 is drawn once but sounds twice: its F notehead lights at both passes.
    const fId = t.notes.find((n) => n.label === 'F')!.id
    expect(t.noteheads.filter((h) => h.id === fId).map((h) => h.onQ)).toEqual([3, 7])
    expect(t.notes.every((n) => t.labels.has(n.id.replace(/-rend\d+$/, '')))).toBe(true)
  })

  test('each pass is a separate note event (keyboard re-attacks need unique ids)', async () => {
    const t = await timeline('repeat.musicxml')
    expect(new Set(t.notes.map((n) => n.id)).size).toBe(t.notes.length)
  })

  // Jumps written with MusicXML <sound> playback attributes, as notation programs export them.
  test('D.C. al Fine: back to the start, stop at Fine', async () => {
    const t = await timeline('dc-al-fine.musicxml')
    expect(t.bars.map((b) => b.number)).toEqual([1, 2, 3, 4, 1, 2])
    expect(labelsInOrder(t)).toEqual(['C', 'D', 'E', 'F', 'C', 'D'])
    expect(t.endQ).toBe(12)
  })

  test('D.S. al Coda: back to the sign, then jump to the coda', async () => {
    const t = await timeline('ds-al-coda.musicxml')
    expect(t.bars.map((b) => b.number)).toEqual([1, 2, 3, 4, 2, 3, 5])
    expect(labelsInOrder(t)).toEqual(['C', 'D', 'E', 'F', 'D', 'E', 'G'])
  })

  test('first and second endings', async () => {
    const t = await timeline('repeat-endings.musicxml')
    expect(t.bars.map((b) => b.number)).toEqual([1, 2, 1, 3])
    expect(t.notes.map((n) => [n.label, n.onQ, n.offQ])).toEqual([
      ['C', 0, 2],
      ['D', 2, 4],
      ['C', 4, 6],
      ['E', 6, 8],
    ])
  })
})
