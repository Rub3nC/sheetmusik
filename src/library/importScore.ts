import type { RawScore, ScoreInput, ScoreKind } from '../score/engine'
import type { Library, ScoreRecord } from './db'

export const ACCEPTED_EXTENSIONS = ['.musicxml', '.xml', '.mxl']

export class ImportError extends Error {}

export function kindForFile(name: string): ScoreKind | null {
  const lower = name.toLowerCase()
  if (lower.endsWith('.mxl')) return 'mxl'
  if (lower.endsWith('.musicxml') || lower.endsWith('.xml')) return 'xml'
  return null
}

export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '')
}

/**
 * Validate a picked file by engraving it, then add it to the library.
 * Throws ImportError with a message naming the file; the library is unchanged on failure.
 */
export async function importScoreFile(
  file: File,
  library: Library,
  engrave: (input: ScoreInput) => Promise<RawScore>,
): Promise<ScoreRecord> {
  const kind = kindForFile(file.name)
  if (!kind) {
    throw new ImportError(
      `Couldn't import "${file.name}": only MusicXML files (.musicxml, .xml, .mxl) are supported.`,
    )
  }
  const data = kind === 'mxl' ? await file.arrayBuffer() : await file.text()
  let raw: RawScore
  try {
    // Engrave a copy so the stored ArrayBuffer is never detached by a transfer.
    raw = await engrave({ kind, data: typeof data === 'string' ? data : data.slice(0) })
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'not a readable MusicXML score'
    throw new ImportError(`Couldn't import "${file.name}": ${reason}.`)
  }
  return library.add({
    title: raw.title || titleFromFileName(file.name),
    fileName: file.name,
    kind,
    data,
  })
}
