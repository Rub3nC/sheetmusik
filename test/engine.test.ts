import { describe, expect, test } from 'vitest'
import { loadScore, meiTitle, ScoreLoadError } from '../src/score/engine'
import { loadFixture, readFixture, toolkit } from './helpers/verovio'

describe('loadScore', () => {
  test('engraves a fixture into SVG, timemap and per-note pitch data', async () => {
    const raw = await loadFixture('marriage-damour-1-4.musicxml')
    expect(raw.title).toBe("Marriage D' Amour")
    expect(raw.svg).toContain('class="note"')
    expect(raw.timemap.length).toBeGreaterThan(0)
    expect(raw.notes).toHaveLength(67)
    expect(raw.notes[0]).toMatchObject({ pname: 'g', oct: 5, midi: 79 })
  })

  test('loads compressed MXL', async () => {
    const raw = await loadFixture('keysig-accidentals.mxl')
    expect(raw.title).toBe('Key Signature and Accidentals')
    expect(raw.notes.length).toBe(11)
  })

  test('untitled score yields empty title', async () => {
    expect((await loadFixture('untitled.musicxml')).title).toBe('')
  })

  test('rejects invalid input', async () => {
    const tk = await toolkit()
    expect(() => loadScore(tk, readFixture('invalid.musicxml'))).toThrow(ScoreLoadError)
  })
})

test('meiTitle unescapes entities', () => {
  expect(meiTitle('<title>Rock &amp; Roll</title>')).toBe('Rock & Roll')
})
