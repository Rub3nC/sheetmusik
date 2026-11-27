// Verovio-facing code shared by the browser worker and Node tests.
// It turns a MusicXML/MXL file into a RawScore: everything the app needs from Verovio,
// as plain serialisable data, so the rest of the app never touches the toolkit.

export type ScoreKind = 'xml' | 'mxl'

export interface ScoreInput {
  kind: ScoreKind
  data: string | ArrayBuffer
}

export interface TimemapEntry {
  qstamp: number
  tstamp: number
  on?: string[]
  off?: string[]
  tempo?: number
  measureOn?: string
}

export interface RawNote {
  id: string
  pname: string
  oct: number
  midi: number
}

export interface RawScore {
  title: string
  svg: string
  mei: string
  timemap: TimemapEntry[]
  notes: RawNote[]
}

/** The subset of the Verovio toolkit API we use (keeps tests and worker decoupled from its typings). */
export interface Toolkit {
  setOptions(options: Record<string, unknown>): boolean
  loadData(data: string): boolean
  loadZipDataBuffer(data: ArrayBuffer): boolean
  renderToSVG(pageNo?: number, xmlDeclaration?: boolean): string
  renderToTimemap(options?: { includeMeasures?: boolean }): unknown[]
  getMEI(options?: Record<string, unknown>): string
  getElementAttr(id: string): Record<string, string>
  getMIDIValuesForElement(id: string): { pitch: number }
}

export const RENDER_OPTIONS = {
  breaks: 'none',
  svgViewBox: true,
  mnumInterval: 1,
  adjustPageHeight: true,
  adjustPageWidth: true,
  header: 'none',
  footer: 'none',
  scale: 40,
  pageMarginTop: 80,
  pageMarginBottom: 40,
  pageMarginLeft: 40,
  pageMarginRight: 40,
} as const

export class ScoreLoadError extends Error {}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
}

export function meiTitle(mei: string): string {
  const m = /<title(?:\s[^>]*)?>([^<]*)<\/title>/.exec(mei)
  return (m?.[1] ?? '').replace(/&(amp|lt|gt|quot|apos);/g, (e) => ENTITIES[e]).trim()
}

export function loadScore(tk: Toolkit, input: ScoreInput): RawScore {
  tk.setOptions({ ...RENDER_OPTIONS })
  let ok: boolean
  try {
    ok =
      input.kind === 'mxl'
        ? tk.loadZipDataBuffer(toArrayBuffer(input.data))
        : tk.loadData(
            typeof input.data === 'string' ? input.data : new TextDecoder().decode(input.data),
          )
  } catch {
    ok = false
  }
  if (!ok) throw new ScoreLoadError('Not a readable MusicXML score')

  const svg = tk.renderToSVG(1)
  const timemap = tk.renderToTimemap({ includeMeasures: true }) as TimemapEntry[]
  const mei = tk.getMEI()
  const ids = [...svg.matchAll(/<g id="([^"]+)" class="note"/g)].map((m) => m[1])
  if (ids.length === 0 || timemap.length === 0)
    throw new ScoreLoadError('The score contains no notes')

  const notes: RawNote[] = ids.map((id) => {
    const attr = tk.getElementAttr(id)
    return {
      id,
      pname: attr.pname,
      oct: Number(attr.oct),
      midi: tk.getMIDIValuesForElement(id).pitch,
    }
  })
  return { title: meiTitle(mei), svg, mei, timemap, notes }
}

function toArrayBuffer(data: string | ArrayBuffer): ArrayBuffer {
  if (typeof data === 'string') throw new ScoreLoadError('MXL data must be binary')
  return data
}
