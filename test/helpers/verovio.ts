import fs from 'node:fs'
import path from 'node:path'
import createVerovioModule from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import { loadScore, type RawScore, type Toolkit } from '../../src/score/engine'

let tkPromise: Promise<Toolkit> | null = null
export function toolkit(): Promise<Toolkit> {
  tkPromise ??= createVerovioModule().then((m) => new VerovioToolkit(m) as unknown as Toolkit)
  return tkPromise
}

export const fixture = (name: string) => path.join(import.meta.dirname, '..', 'fixtures', name)

export function readFixture(name: string): { kind: 'xml' | 'mxl'; data: string | ArrayBuffer } {
  const file = fixture(name)
  if (name.endsWith('.mxl')) {
    const b = fs.readFileSync(file)
    return {
      kind: 'mxl',
      data: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer,
    }
  }
  return { kind: 'xml', data: fs.readFileSync(file, 'utf8') }
}

export async function loadFixture(name: string): Promise<RawScore> {
  return loadScore(await toolkit(), readFixture(name))
}
