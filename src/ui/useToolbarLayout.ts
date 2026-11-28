// Measures the control bar's items and decides which groups fit (see toolbarPlan.ts).
import { useLayoutEffect, useState, type RefObject } from 'react'
import { OVERFLOW_ORDER, planToolbar, type OverflowGroup, type ToolbarPlan } from './toolbarPlan'

const isGroup = (g: string | undefined): g is OverflowGroup =>
  !!g && (OVERFLOW_ORDER as readonly string[]).includes(g)

/**
 * `bar` is the visible bar; `measure` is a hidden copy holding every item at its natural width,
 * each wrapped in an element with `data-item` (key) and `data-group` (overflow group, if any),
 * plus compact variants marked `data-compact-for` (the key they shrink).
 * Re-plans when either resizes, so label changes (tempo, loop range) are picked up too.
 */
export function useToolbarLayout(
  bar: RefObject<HTMLElement | null>,
  measure: RefObject<HTMLElement | null>,
  moreWidth = 44,
): ToolbarPlan {
  const [plan, setPlan] = useState<ToolbarPlan>({ hidden: new Set(), showMore: false })

  useLayoutEffect(() => {
    const barEl = bar.current
    const measureEl = measure.current
    if (!barEl || !measureEl) return
    const update = () => {
      const cs = getComputedStyle(barEl)
      const available = barEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const gap = parseFloat(cs.columnGap) || 0
      // Compact variants (data-compact-for="<key>") give an item its width in the `compact` stage.
      const compact = new Map(
        [...measureEl.querySelectorAll<HTMLElement>('[data-compact-for]')].map((el) => [
          el.dataset.compactFor!,
          el.getBoundingClientRect().width,
        ]),
      )
      const items = [...measureEl.querySelectorAll<HTMLElement>('[data-item]')].map((el) => ({
        key: el.dataset.item!,
        width: el.getBoundingClientRect().width,
        group: isGroup(el.dataset.group) ? el.dataset.group : null,
        compact: compact.get(el.dataset.item!),
      }))
      const next = planToolbar({ available, gap, items, moreWidth })
      setPlan((prev) =>
        prev.showMore === next.showMore &&
        prev.hidden.size === next.hidden.size &&
        [...next.hidden].every((g) => prev.hidden.has(g))
          ? prev
          : next,
      )
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(barEl)
    ro.observe(measureEl)
    return () => ro.disconnect()
  }, [bar, measure, moreWidth])

  return plan
}
