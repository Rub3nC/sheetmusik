// On-screen piano keyboard (SVG). Lights keys by hand, re-triggers on repeated notes,
// and eases its visible range to follow the music.
import { HIGHEST, isBlack, keyX, LOWEST, octaveLabel, planView, type ViewRange } from './layout'

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface SoundingNote {
  id: string
  midi: number
  staff: number
  label: string
}

interface Key {
  midi: number
  black: boolean
  x: number
  rect: SVGRectElement
  name: SVGTextElement
  octave: SVGTextElement | null
  ids: Set<string>
  attacks: number
}

export class KeyboardView {
  readonly svg: SVGSVGElement
  private readonly container: HTMLElement
  private readonly group: SVGGElement
  private readonly keys = new Map<number, Key>()
  private view: ViewRange
  private target: ViewRange
  private laidOutWidth = 0
  private laidOutHeight = 0

  constructor(container: HTMLElement, initial: ViewRange = { lo: 16, hi: 38 }) {
    this.container = container
    this.view = { ...initial }
    this.target = { ...initial }
    this.svg = document.createElementNS(SVG_NS, 'svg')
    this.svg.setAttribute('class', 'keyboard')
    this.svg.innerHTML = `<defs><linearGradient id="kb-split" x1="0" x2="1" y1="0" y2="0">
      <stop offset="50%" stop-color="var(--rh)"/><stop offset="50%" stop-color="var(--lh)"/></linearGradient></defs>`
    this.group = document.createElementNS(SVG_NS, 'g')
    this.svg.append(this.group)

    const whites: Key[] = []
    const blacks: Key[] = []
    for (let midi = LOWEST; midi <= HIGHEST; midi++) {
      const black = isBlack(midi)
      const rect = document.createElementNS(SVG_NS, 'rect')
      rect.setAttribute('class', `key ${black ? 'black' : 'white'}`)
      rect.dataset.midi = String(midi)
      const name = document.createElementNS(SVG_NS, 'text')
      name.setAttribute('class', 'key-name')
      let octave: SVGTextElement | null = null
      if (midi % 12 === 0) {
        octave = document.createElementNS(SVG_NS, 'text')
        octave.setAttribute('class', 'key-octave')
        octave.textContent = octaveLabel(midi)
      }
      const key: Key = {
        midi,
        black,
        x: keyX(midi),
        rect,
        name,
        octave,
        ids: new Set(),
        attacks: 0,
      }
      this.keys.set(midi, key)
      ;(black ? blacks : whites).push(key)
    }
    // Black keys drawn last so they sit on top.
    for (const k of [...whites, ...blacks])
      this.group.append(k.rect, ...(k.octave ? [k.octave] : []), k.name)
    container.replaceChildren(this.svg)
    this.layout()
  }

  /**
   * Light exactly these sounding notes (filled). A new note on an already lit key re-triggers it.
   * `guide` notes are the user's to play (hand practice): their keys are outlined, not filled,
   * unless the key is also sounding, in which case it shows as sounding.
   */
  setSounding(notes: SoundingNote[], guide: SoundingNote[] = []): void {
    const group = (list: SoundingNote[]) => {
      const byKey = new Map<number, SoundingNote[]>()
      for (const n of list) {
        const l = byKey.get(n.midi)
        if (l) l.push(n)
        else byKey.set(n.midi, [n])
      }
      return byKey
    }
    const byKey = group(notes)
    const guideByKey = group(guide)
    for (const key of this.keys.values()) {
      const sounding = byKey.get(key.midi) ?? []
      const yours = sounding.length ? [] : (guideByKey.get(key.midi) ?? [])
      const ids = new Set(sounding.map((n) => n.id))
      const attacked = sounding.some((n) => !key.ids.has(n.id))
      const wasLit = key.ids.size > 0
      key.ids = ids
      const shown = sounding.length ? sounding : yours
      const rh = shown.some((n) => n.staff !== 2)
      const lh = shown.some((n) => n.staff === 2)
      const cls = key.rect.classList
      cls.toggle('guide', yours.length > 0)
      cls.toggle('rh', rh && !lh)
      cls.toggle('lh', lh && !rh)
      cls.toggle('both', rh && lh)
      if (attacked) {
        key.attacks++
        key.rect.dataset.attacks = String(key.attacks)
        if (wasLit) {
          // Restart the press animation so a repeated note is visibly a new press.
          cls.remove('lit')
          void key.rect.getBoundingClientRect()
        }
      }
      cls.toggle('lit', sounding.length > 0)
      key.name.textContent = shown[0]?.label ?? ''
    }
  }

  setNamesVisible(visible: boolean): void {
    this.svg.classList.toggle('show-names', visible)
  }

  /** Ask the view to show pitches minMidi..maxMidi (eased in tick()). */
  showRange(need: ViewRange | null): void {
    this.target = planView(this.target, need)
  }

  /** Jump straight to the target (no easing). */
  snap(): void {
    this.view = { ...this.target }
    this.layout()
  }

  /** Advance easing by dt seconds. */
  tick(dt: number): void {
    const k = Math.min(1, dt * 6)
    const lo = this.view.lo + (this.target.lo - this.view.lo) * k
    const hi = this.view.hi + (this.target.hi - this.view.hi) * k
    if (Math.abs(lo - this.view.lo) < 1e-3 && Math.abs(hi - this.view.hi) < 1e-3) {
      if (
        this.container.clientWidth !== this.laidOutWidth ||
        this.container.clientHeight !== this.laidOutHeight
      )
        this.layout()
      return
    }
    this.view = { lo, hi }
    this.layout()
  }

  get visibleRange(): ViewRange {
    return { ...this.view }
  }

  attacksOn(midi: number): number {
    return this.keys.get(midi)?.attacks ?? 0
  }

  private layout(): void {
    const W = this.container.clientWidth || 800
    const H = this.container.clientHeight || 120
    this.laidOutWidth = W
    this.laidOutHeight = H
    const kw = W / (this.view.hi - this.view.lo)
    const bw = kw * 0.6
    const bh = H * 0.62
    this.svg.setAttribute('width', String(W))
    this.svg.setAttribute('height', String(H))
    this.group.setAttribute('transform', `translate(${-this.view.lo * kw},0)`)
    const fontSize = Math.max(9, Math.min(16, kw * 0.38))
    for (const key of this.keys.values()) {
      const r = key.rect
      if (key.black) {
        set(r, { x: key.x * kw - bw / 2, y: 0, width: bw, height: bh, rx: 2 })
        set(key.name, { x: key.x * kw, y: bh - 6, 'font-size': fontSize * 0.85 })
      } else {
        set(r, { x: key.x * kw + 0.5, y: 0, width: kw - 1, height: H, rx: 3 })
        set(key.name, { x: key.x * kw + kw / 2, y: H - fontSize * 1.8, 'font-size': fontSize })
        if (key.octave)
          set(key.octave, { x: key.x * kw + kw / 2, y: H - 5, 'font-size': fontSize * 0.8 })
      }
    }
  }
}

function set(e: Element, attrs: Record<string, number>): void {
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(Math.round(v * 100) / 100))
}
