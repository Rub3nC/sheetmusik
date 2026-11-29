// Imperative manager for the engraved score: note-name labels, highlights, bar geometry,
// loop/start markers, playback cursor and auto-follow scrolling. The SVG is never re-rendered.
import { barIndexAt } from './time'
import type { Bar, Timeline } from './timeline'
import {
  ABOVE_STAFF_MARKS,
  centredScrollTop,
  clampZoom,
  minZoom,
  roomAbove,
  staffBand,
  svgHeightFor,
  type Band,
} from './zoom'

const SVG_NS = 'http://www.w3.org/2000/svg'
/** Distance between staff lines in Verovio's SVG units. */
const STAFF_SPACE = 180
const NOTEHEAD_WIDTH = 215
/** Minimum vertical distance between label baselines in a chord. */
const LABEL_GAP = 150

export interface BarGeometry {
  left: number
  right: number
}

/** Horizontal extent (content px) of all noteheads starting at one score position. */
interface OnsetColumn {
  q: number
  left: number
  right: number
}

export class ScoreDisplay {
  readonly scroller: HTMLElement
  private readonly content: HTMLElement
  private readonly timeline: Timeline
  private readonly noteEls = new Map<string, Element>()
  private active = new Set<string>()
  private geometry: BarGeometry[] = []
  private readonly cursor: HTMLElement
  private onsets: OnsetColumn[] = []
  private stavesTop = 0
  private stavesBottom = 0
  private cursorKey = ''
  private cursorQ: number | null = null
  private readonly loopMarker: HTMLElement
  private readonly startMarker: HTMLElement
  private programmaticScrollUntil = 0
  private scrollTargetValue = 0
  private readonly svg: SVGSVGElement | null
  private readonly band: Band
  private zoom = 1
  private loopState: { range: { startBar: number; endBar: number } | null; enabled: boolean } = {
    range: null,
    enabled: false,
  }
  private startBarState: number | null = null
  private pinch: { startDist: number; ratio: number; cx: number; cy: number } | null = null
  /** Called when the user changes zoom by pinching. */
  onZoomChange: (zoom: number) => void = () => {}

  constructor(scroller: HTMLElement, svg: string, timeline: Timeline, zoom = 1) {
    this.scroller = scroller
    this.timeline = timeline
    scroller.replaceChildren()
    this.content = el('div', 'score-content')
    this.content.innerHTML = svg
    this.loopMarker = el('div', 'loop-marker')
    this.startMarker = el('div', 'start-marker')
    this.cursor = el('div', 'cursor')
    this.content.append(this.loopMarker, this.startMarker, this.cursor)
    scroller.append(this.content)

    for (const note of this.content.querySelectorAll('g.note')) this.noteEls.set(note.id, note)
    this.addLabels()
    this.svg = this.content.querySelector<SVGSVGElement>(':scope > svg')
    this.band = (this.svg && staffBand(this.svg, roomAbove(marksAbove(this.svg)))) ?? {
      top: 0,
      bottom: 1,
    }
    this.zoom = clampZoom(zoom, this.band)
    this.measure()
    this.scroller.scrollTop = centredScrollTop(
      this.scroller.clientHeight,
      this.svg?.getBoundingClientRect().height ?? 0,
      this.band,
    )
    this.attachPinch()
  }

  get zoomLevel(): number {
    return this.zoom
  }

  get minZoom(): number {
    return minZoom(this.band)
  }

  /**
   * Change zoom, keeping the content under the focus point (client coordinates; default: view centre)
   * in place horizontally. Vertically, re-centre the staves, or keep the focus point when given (pinch).
   */
  setZoom(zoom: number, focus?: { clientX: number; clientY: number }): number {
    const next = clampZoom(zoom, this.band)
    const area = this.scroller.getBoundingClientRect()
    const fx = focus ? focus.clientX - area.left : this.scroller.clientWidth / 2
    const fy = focus ? focus.clientY - area.top : this.scroller.clientHeight / 2
    const oldW = this.content.scrollWidth || 1
    const oldH = this.content.scrollHeight || 1
    const xFrac = (this.scroller.scrollLeft + fx) / oldW
    const yFrac = (this.scroller.scrollTop + fy) / oldH
    this.zoom = next
    this.measure()
    this.programmaticScrollUntil = performance.now() + 150
    this.scroller.scrollLeft = xFrac * this.content.scrollWidth - fx
    this.scroller.scrollTop = focus
      ? yFrac * this.content.scrollHeight - fy
      : centredScrollTop(this.scroller.clientHeight, this.content.scrollHeight, this.band)
    return next
  }

  /**
   * Re-fit after the score area changed size (window resize, full screen, rotation): keep the zoom
   * level and the horizontal position, and re-centre the staves vertically.
   */
  refit(): void {
    if (!this.isPinching()) this.setZoom(this.zoom)
  }

  /** Two-finger pinch: CSS-scale while moving, one real re-layout on release. */
  private attachPinch(): void {
    const el = this.scroller
    const dist = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    el.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 2) return
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2
        const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2
        this.pinch = { startDist: dist(e.touches), ratio: 1, cx, cy }
        const c = this.content.getBoundingClientRect()
        this.content.style.transformOrigin = `${cx - c.left}px ${cy - c.top}px`
      },
      { passive: true },
    )
    el.addEventListener(
      'touchmove',
      (e) => {
        if (!this.pinch || e.touches.length !== 2) return
        e.preventDefault()
        const ratio = dist(e.touches) / this.pinch.startDist
        const target = clampZoom(this.zoom * ratio, this.band)
        this.pinch.ratio = target / this.zoom
        this.content.style.transform = `scale(${this.pinch.ratio})`
      },
      { passive: false },
    )
    const end = (e: TouchEvent) => {
      if (!this.pinch || e.touches.length >= 2) return
      const { ratio, cx, cy } = this.pinch
      this.pinch = null
      this.content.style.transform = ''
      if (Math.abs(ratio - 1) > 0.01) {
        this.onZoomChange(this.setZoom(this.zoom * ratio, { clientX: cx, clientY: cy }))
      }
    }
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
  }

  isPinching(): boolean {
    return this.pinch !== null
  }

  /**
   * Append a letter-name label beside every notehead (hidden unless .show-names is set).
   * Labels of a chord share one column right of its rightmost notehead and are nudged apart vertically.
   */
  private addLabels(): void {
    const placed = new Set<Element>()
    const place = (notes: Element[]) => {
      const heads = notes
        .map((note) => ({
          note,
          pos: noteheadPosition(note),
          label: this.timeline.labels.get(note.id),
        }))
        .filter(
          (h): h is { note: Element; pos: { x: number; y: number }; label: string } =>
            !!h.pos && !!h.label,
        )
      if (heads.length === 0) return
      const x = Math.max(...heads.map((h) => h.pos.x)) + NOTEHEAD_WIDTH + 25
      // Bottom-up, keep at least LABEL_GAP between baselines (SVG y grows downwards).
      heads.sort((a, b) => b.pos.y - a.pos.y)
      let lastY = Infinity
      for (const h of heads) {
        const y = Math.min(h.pos.y + STAFF_SPACE * 0.32, lastY - LABEL_GAP)
        lastY = y
        const text = document.createElementNS(SVG_NS, 'text')
        text.setAttribute('class', 'note-name')
        text.setAttribute('x', String(x))
        text.setAttribute('y', String(y))
        text.textContent = h.label
        h.note.append(text)
        placed.add(h.note)
      }
    }
    for (const chord of this.content.querySelectorAll('g.chord'))
      place([...chord.querySelectorAll('g.note')])
    for (const note of this.noteEls.values()) if (!placed.has(note)) place([note])
  }

  /** Size the SVG for the current zoom, then recompute bar x-ranges (CSS px within the content). */
  measure(): void {
    const svg = this.svg
    const vb = svg?.viewBox.baseVal
    if (svg && vb && vb.height > 0) {
      const h = svgHeightFor(this.scroller.clientHeight, this.band, this.zoom)
      svg.style.height = `${h}px`
      svg.style.width = `${(h * vb.width) / vb.height}px`
    }
    const origin = this.content.getBoundingClientRect().left
    this.geometry = this.timeline.bars.map((bar) => {
      const staff = this.content.querySelector(`[id="${bar.measureId}"] g.staff`)
      const r = (
        staff ?? this.content.querySelector(`[id="${bar.measureId}"]`)
      )?.getBoundingClientRect()
      return r ? { left: r.left - origin, right: r.right - origin } : { left: 0, right: 0 }
    })
    this.measureOnsets()
    // Markers are positioned in px, so re-apply them after any re-layout.
    this.setLoop(this.loopState.range, this.loopState.enabled)
    this.setStartBar(this.startBarState)
    this.cursorKey = ''
    this.setCursor(this.cursorQ)
  }

  /** Cache each onset's notehead column and the staves' vertical extent, for the cursor. */
  private measureOnsets(): void {
    const c = this.content.getBoundingClientRect()
    const columns = new Map<number, OnsetColumn>()
    for (const head of this.timeline.noteheads) {
      const r = this.noteEls.get(head.id)?.querySelector('g.notehead')?.getBoundingClientRect()
      if (!r || r.width === 0) continue
      const left = r.left - c.left
      const right = r.right - c.left
      const col = columns.get(head.onQ)
      if (col) {
        col.left = Math.min(col.left, left)
        col.right = Math.max(col.right, right)
      } else columns.set(head.onQ, { q: head.onQ, left, right })
    }
    this.onsets = [...columns.values()].sort((a, b) => a.q - b.q)
    const staves = [
      ...(this.content.querySelector('g.measure')?.querySelectorAll(':scope > g.staff') ?? []),
    ]
      .map((st) => st.getBoundingClientRect())
      .filter((r) => r.height > 0)
    if (staves.length) {
      const pad = (staves[0].height / 4) * 1.5 // 1.5 staff spaces
      this.stavesTop = Math.min(...staves.map((r) => r.top)) - c.top - pad
      this.stavesBottom = Math.max(...staves.map((r) => r.bottom)) - c.top + pad
    }
  }

  get barGeometry(): readonly BarGeometry[] {
    return this.geometry
  }

  setNamesVisible(visible: boolean): void {
    // On the content element, not the scroller: React owns the scroller's className.
    this.content.classList.toggle('show-names', visible)
  }

  /** Highlight exactly these notehead ids. */
  setActive(ids: Iterable<string>): void {
    const next = new Set(ids)
    for (const id of this.active)
      if (!next.has(id)) this.noteEls.get(id)?.classList.remove('active')
    for (const id of next) if (!this.active.has(id)) this.noteEls.get(id)?.classList.add('active')
    this.active = next
  }

  /** Bar index at a viewport clientX, or null if outside any bar. */
  barAtClientX(clientX: number): number | null {
    const x = clientX - this.content.getBoundingClientRect().left
    const i = this.geometry.findIndex((g) => x >= g.left && x < g.right)
    return i >= 0 ? i : null
  }

  /** x position (content px) of score position q, interpolated within its bar. */
  xAtQ(q: number): number {
    const bars = this.timeline.bars
    if (bars.length === 0) return 0
    const i = barIndexAt(bars, q)
    const bar: Bar = bars[i]
    const g = this.geometry[i]
    const frac = Math.min(1, Math.max(0, (q - bar.startQ) / (bar.endQ - bar.startQ || 1)))
    return g.left + frac * (g.right - g.left)
  }

  /**
   * Put the cursor on the notes sounding at q: the latest onset at or before q. During a rest with no
   * onset yet in the current bar, it sits at the bar start. null hides it.
   */
  setCursor(q: number | null): void {
    this.cursorQ = q
    if (q === null || this.geometry.length === 0) {
      this.cursor.style.display = 'none'
      this.cursorKey = ''
      return
    }
    const bars = this.timeline.bars
    const barIdx = barIndexAt(bars, q)
    // Last onset with onQ <= q.
    let lo = 0
    let hi = this.onsets.length - 1
    let idx = -1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (this.onsets[mid].q <= q + 1e-9) {
        idx = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    const col = this.onsets[idx]
    const inBar = col && col.q >= bars[barIdx].startQ - 1e-9
    const key = inBar ? `n${idx}` : `b${barIdx}`
    if (key === this.cursorKey) return
    this.cursorKey = key
    const pad = 6
    const left = inBar ? col.left - pad : this.geometry[barIdx].left + 2
    const width = inBar ? col.right - col.left + 2 * pad : 18
    Object.assign(this.cursor.style, {
      display: 'block',
      transform: `translateX(${left}px)`,
      width: `${width}px`,
      top: `${this.stavesTop}px`,
      height: `${this.stavesBottom - this.stavesTop}px`,
    })
  }

  /** Cursor box in content px (for tests and debugging). */
  cursorBox(): { left: number; right: number } | null {
    if (this.cursor.style.display !== 'block') return null
    const left = Number(/translateX\(([-\d.]+)px\)/.exec(this.cursor.style.transform)?.[1] ?? 0)
    return { left, right: left + parseFloat(this.cursor.style.width) }
  }

  setLoop(range: { startBar: number; endBar: number } | null, enabled: boolean): void {
    this.loopState = { range, enabled }
    if (!range || this.geometry.length === 0) {
      this.loopMarker.style.display = 'none'
      return
    }
    const a = this.geometry[Math.min(range.startBar, range.endBar)]
    const b = this.geometry[Math.max(range.startBar, range.endBar)]
    Object.assign(this.loopMarker.style, {
      display: 'block',
      left: `${a.left}px`,
      width: `${b.right - a.left}px`,
    })
    this.loopMarker.classList.toggle('disabled', !enabled)
  }

  setStartBar(index: number | null): void {
    this.startBarState = index
    if (index === null || !this.geometry[index]) {
      this.startMarker.style.display = 'none'
      return
    }
    Object.assign(this.startMarker.style, {
      display: 'block',
      left: `${this.geometry[index].left}px`,
    })
  }

  /**
   * Page-turn style follow: when q passes 75% of the view (or is off-screen), scroll so it sits at 15%.
   * `force` scrolls to the current position immediately (used when the user re-enables follow).
   */
  follow(q: number, force = false): void {
    const x = this.xAtQ(q)
    const { clientWidth } = this.scroller
    // While a page turn is animating, judge against where it is heading. Re-issuing the smooth
    // scroll every frame would restart it (crawling a few px per frame) and override user swipes.
    const left = this.scrollTarget ?? this.scroller.scrollLeft
    if (force || x < left || x > left + clientWidth * 0.75) {
      this.scrollTo(x - clientWidth * 0.15, true)
    }
  }

  scrollToBar(index: number): void {
    const g = this.geometry[index]
    if (!g) return
    const { scrollLeft, clientWidth } = this.scroller
    if (g.left < scrollLeft || g.right > scrollLeft + clientWidth)
      this.scrollTo(g.left - clientWidth * 0.15, false)
  }

  private scrollTo(left: number, smooth: boolean): void {
    const max = this.scroller.scrollWidth - this.scroller.clientWidth
    const target = Math.min(Math.max(0, left), Math.max(0, max))
    this.programmaticScrollUntil = performance.now() + (smooth ? 800 : 100)
    this.scrollTargetValue = target
    this.scroller.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'instant' })
  }

  /** Target of the page turn in flight, or null once it has finished (or the user took over). */
  private get scrollTarget(): number | null {
    return this.isProgrammaticScroll() ? this.scrollTargetValue : null
  }

  /** The user scrolled: forget any page turn in flight. */
  cancelProgrammaticScroll(): void {
    this.programmaticScrollUntil = 0
  }

  /** True while a scroll we started is still animating (used to tell user scrolls apart). */
  isProgrammaticScroll(): boolean {
    return performance.now() < this.programmaticScrollUntil
  }
}

/** Notehead origin (left edge, vertical centre) from its glyph's translate(x, y). */
function noteheadPosition(note: Element): { x: number; y: number } | null {
  const use = note.querySelector('g.notehead use')
  const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(
    use?.getAttribute('transform') ?? '',
  )
  return m ? { x: Number(m[1]), y: Number(m[2]) } : null
}

/**
 * How far text and signs (D.S., tempo, 8va, voltas…) reach above the top staff line, in staff spaces,
 * measured in the rendered SVG. 0 when there are none or the SVG isn't laid out.
 */
export function marksAbove(svg: SVGSVGElement): number {
  const staff = svg.querySelector('g.measure > g.staff')
  const lines = [...(staff?.querySelectorAll(':scope > path') ?? [])]
    .map((p) => p.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height * 20 < r.width)
    .map((r) => r.top)
  if (lines.length < 2) return 0
  const top = Math.min(...lines)
  const space = (Math.max(...lines) - top) / (lines.length - 1)
  if (!(space > 0)) return 0
  let above = 0
  for (const mark of svg.querySelectorAll(ABOVE_STAFF_MARKS)) {
    const r = mark.getBoundingClientRect()
    if (r.height > 0) above = Math.max(above, (top - r.top) / space)
  }
  return above
}

function el(tag: string, className: string): HTMLElement {
  const e = document.createElement(tag)
  e.className = className
  return e
}
