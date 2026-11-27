// Piano key geometry and viewport planning, in "white-key units" (one white key = 1).

export const LOWEST = 21 // A0
export const HIGHEST = 108 // C8
const BLACK_PCS = new Set([1, 3, 6, 8, 10])

export const isBlack = (midi: number): boolean => BLACK_PCS.has(midi % 12)

/** Left edge (white units) of a white key, or the centre of a black key. */
export function keyX(midi: number): number {
  let whites = 0
  for (let m = LOWEST; m < midi; m++) if (!isBlack(m)) whites++
  return whites
}

export const TOTAL_WHITES = keyX(HIGHEST) + 1 // 52

export interface ViewRange {
  lo: number
  hi: number
}

/** White-unit span [lo, hi) that must be visible to show these pitches. */
export function spanFor(minMidi: number, maxMidi: number): ViewRange {
  const lo = isBlack(minMidi) ? keyX(minMidi) - 0.5 : keyX(minMidi)
  const hi = isBlack(maxMidi) ? keyX(maxMidi) + 0.5 : keyX(maxMidi) + 1
  return { lo, hi }
}

export const MIN_WHITES = 15 // two octaves plus one key
export const DEFAULT_WHITES = 22 // about three octaves

/**
 * Next viewport given the current one and the span that must be visible.
 * Keeps the current view when it already shows everything (so it doesn't jump on every note),
 * zooms out when the span is wider than the default, and zooms back in when the view is much too wide.
 */
export function planView(
  current: ViewRange,
  need: ViewRange | null,
  defaultWhites = DEFAULT_WHITES,
): ViewRange {
  if (!need) return current
  const margin = 1
  const needWidth = need.hi - need.lo + 2 * margin
  const desired = Math.min(TOTAL_WHITES, Math.max(MIN_WHITES, defaultWhites, needWidth))
  const width = current.hi - current.lo
  const fits = need.lo >= current.lo && need.hi <= current.hi
  const tooWide = width > desired * 1.5
  if (fits && width >= needWidth - 2 * margin && !tooWide) return current
  const centre = (need.lo + need.hi) / 2
  const lo = Math.min(TOTAL_WHITES - desired, Math.max(0, centre - desired / 2))
  return { lo, hi: lo + desired }
}

export const octaveLabel = (midi: number): string => `C${Math.floor(midi / 12) - 1}`
