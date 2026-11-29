// Zoom maths for the single-line score. Zoom 1 = the staves band fills the score area's height.

export const ZOOM_MAX = 3
export const ZOOM_STEP = 1.25

/** Vertical band of the staves, as fractions (0..1) of the SVG's height. */
export interface Band {
  top: number
  bottom: number
}

/** Room kept above the top staff (bar numbers, labels) and below the bottom staff, in staff spaces. */
const ABOVE_SPACES = 3
const BELOW_SPACES = 2.5
const STAFF_SPACE = 180
/** Most room kept above the top staff for text and signs; anything higher is cut off at the fit zoom. */
export const MAX_ABOVE_SPACES = 6

/** Text and signs drawn above the staff that the fit tries to keep visible (not notes). */
export const ABOVE_STAFF_MARKS = [
  'dir',
  'tempo',
  'repeatMark',
  'voltaBracket',
  'octave',
  'fermata',
  'reh',
  'dynam',
  'mNum',
  'trill',
  'mordent',
  'turn',
  'harm',
]
  .map((c) => `g.${c}`)
  .join(', ')

/**
 * Room above the top staff line, in staff spaces, for marks reaching `marksAbove` spaces above it:
 * at least the default, at most MAX_ABOVE_SPACES, with a little padding.
 */
export function roomAbove(marksAbove: number): number {
  return Math.min(MAX_ABOVE_SPACES, Math.max(ABOVE_SPACES, marksAbove + 0.3))
}

/**
 * The staves band from Verovio's SVG: the first bar's staff lines, plus a margin (`aboveSpaces`
 * staff spaces above, see `roomAbove`).
 * Staff line y values are in the inner "definition-scale" units, offset by the page-margin translate.
 */
export function staffBand(
  svg: SVGSVGElement | Element,
  aboveSpaces: number = ABOVE_SPACES,
): Band | null {
  const inner = svg.querySelector('svg.definition-scale')
  const viewBox = inner
    ?.getAttribute('viewBox')
    ?.split(/[\s,]+/)
    .map(Number)
  const innerHeight = viewBox?.[3]
  const margin = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(
    svg.querySelector('g.page-margin')?.getAttribute('transform') ?? '',
  )
  const offsetY = margin ? Number(margin[2]) : 0
  const measure = svg.querySelector('g.measure')
  if (!innerHeight || !measure) return null
  const ys: number[] = []
  for (const staff of measure.querySelectorAll(':scope > g.staff')) {
    for (const path of staff.querySelectorAll(':scope > path')) {
      const m = /^M\s*-?[\d.]+\s+(-?[\d.]+)\s+L\s*-?[\d.]+\s+(-?[\d.]+)/.exec(
        path.getAttribute('d') ?? '',
      )
      if (m && m[1] === m[2]) ys.push(Number(m[1]))
    }
  }
  if (ys.length === 0) return null
  const top = (offsetY + Math.min(...ys) - aboveSpaces * STAFF_SPACE) / innerHeight
  const bottom = (offsetY + Math.max(...ys) + BELOW_SPACES * STAFF_SPACE) / innerHeight
  return { top: Math.max(0, top), bottom: Math.min(1, bottom) }
}

/** Smallest zoom: the whole SVG fits the height. */
export const minZoom = (band: Band): number => Math.min(1, band.bottom - band.top)

export function clampZoom(zoom: number, band: Band): number {
  return Math.min(ZOOM_MAX, Math.max(minZoom(band), zoom))
}

/** SVG height in CSS px for a zoom level. */
export function svgHeightFor(areaHeight: number, band: Band, zoom: number): number {
  return (areaHeight / (band.bottom - band.top)) * clampZoom(zoom, band)
}

/** scrollTop that centres the staves band vertically. */
export function centredScrollTop(areaHeight: number, svgHeight: number, band: Band): number {
  const bandTop = band.top * svgHeight
  const bandHeight = (band.bottom - band.top) * svgHeight
  return Math.max(0, bandTop - (areaHeight - bandHeight) / 2)
}
