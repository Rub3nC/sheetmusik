import 'fake-indexeddb/auto'
import fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import { Library } from '../src/library/db'
import { ImportError, importScoreFile, kindForFile } from '../src/library/importScore'
import { loadScore, type ScoreInput } from '../src/score/engine'
import { fixture, toolkit } from './helpers/verovio'

let n = 0
const engrave = async (input: ScoreInput) => loadScore(await toolkit(), input)
const fileFrom = (name: string, as = name) => new File([fs.readFileSync(fixture(name))], as)

describe('importScoreFile', () => {
  test('imports uncompressed MusicXML using its title', async () => {
    const lib = new Library(`imp-${n++}`)
    const rec = await importScoreFile(fileFrom('marriage-damour-1-4.musicxml'), lib, engrave)
    expect(rec.title).toBe("Marriage D' Amour")
    expect(rec.kind).toBe('xml')
    expect((await lib.list()).map((s) => s.title)).toEqual(["Marriage D' Amour"])
  })

  test('imports compressed MXL and stores binary data', async () => {
    const lib = new Library(`imp-${n++}`)
    const rec = await importScoreFile(fileFrom('keysig-accidentals.mxl'), lib, engrave)
    expect(rec.title).toBe('Key Signature and Accidentals')
    expect((await lib.get(rec.id))?.data).toBeInstanceOf(ArrayBuffer)
  })

  test('falls back to the file name when the score has no title', async () => {
    const lib = new Library(`imp-${n++}`)
    const rec = await importScoreFile(
      fileFrom('untitled.musicxml', 'My Etude.musicxml'),
      lib,
      engrave,
    )
    expect(rec.title).toBe('My Etude')
  })

  test('rejects invalid files with a message naming the file, leaving the library unchanged', async () => {
    const lib = new Library(`imp-${n++}`)
    const err = await importScoreFile(fileFrom('invalid.musicxml'), lib, engrave).catch((e) => e)
    expect(err).toBeInstanceOf(ImportError)
    expect(err.message).toContain('"invalid.musicxml"')
    expect(await lib.list()).toEqual([])
  })

  test('rejects unsupported extensions', async () => {
    const lib = new Library(`imp-${n++}`)
    await expect(importScoreFile(new File(['x'], 'song.pdf'), lib, engrave)).rejects.toThrow(
      /song\.pdf/,
    )
  })
})

test('kindForFile', () => {
  expect(kindForFile('a.MXL')).toBe('mxl')
  expect(kindForFile('a.musicxml')).toBe('xml')
  expect(kindForFile('a.xml')).toBe('xml')
  expect(kindForFile('a.pdf')).toBeNull()
})
