// Which control-bar groups fit, given measured widths (pure, so it can be unit tested).
// The bar never scrolls: groups leave in a fixed priority order into the More menu instead.

/** Groups that can leave the bar, in the order they leave. */
/**
 * Groups that can leave the bar, in the order they leave. `compact` is the last resort for very
 * narrow bars (portrait): its items move to the menu and items with a `compact` width shrink to it.
 */
export const OVERFLOW_ORDER = [
  'title',
  'zoom',
  'fullscreen',
  'practice',
  'edit',
  'compact',
] as const
export type OverflowGroup = (typeof OVERFLOW_ORDER)[number]

export interface ToolbarItem {
  key: string
  /** Natural width in CSS px. */
  width: number
  /** null = always stays in the bar (back, play, tempo, loop). */
  group: OverflowGroup | null
  /** Width once the `compact` stage is active (e.g. the loop button as an icon only). */
  compact?: number
}

export interface ToolbarInput {
  /** Width available for the items (the bar's content box). */
  available: number
  /** Gap between items. */
  gap: number
  items: ToolbarItem[]
  /** Width of the More button, counted only when something is hidden. */
  moreWidth: number
  /** The title is flexible: it stays if at least this much room is left for it. */
  titleMin?: number
}

export interface ToolbarPlan {
  hidden: Set<OverflowGroup>
  showMore: boolean
}

export const TITLE_MIN = 80

export function planToolbar({
  available,
  gap,
  items,
  moreWidth,
  titleMin = TITLE_MIN,
}: ToolbarInput): ToolbarPlan {
  const hidden = new Set<OverflowGroup>()
  const fits = () => {
    const shown = items.filter((i) => !(i.group && hidden.has(i.group)))
    // The title shrinks: it only needs its minimum.
    const widths = shown.map((i) =>
      i.group === 'title'
        ? Math.min(i.width, titleMin)
        : hidden.has('compact') && i.compact !== undefined
          ? i.compact
          : i.width,
    )
    // Anything other than the title in the menu brings the More button.
    const needsMore = [...hidden].some((g) => g !== 'title')
    const count = shown.length + (needsMore ? 1 : 0)
    const total =
      widths.reduce((a, b) => a + b, 0) + (needsMore ? moreWidth : 0) + Math.max(0, count - 1) * gap
    return total <= available
  }
  for (const group of OVERFLOW_ORDER) {
    if (fits()) break
    if (items.some((i) => i.group === group)) hidden.add(group)
  }
  return { hidden, showMore: [...hidden].some((g) => g !== 'title') }
}
