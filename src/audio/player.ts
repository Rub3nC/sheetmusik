// Plays a Timeline on the Tone.js Transport. Transport ticks = score position (PPQ per quarter note),
// so tempo scaling is a bpm change and looping uses the Transport's native, gapless loop.
import * as Tone from 'tone'
import { allBeats, countIn } from '../score/beats'
import { PPQ, qToTicks, tempoAt, ticksToQ } from '../score/time'
import type { Timeline } from '../score/timeline'
import { createClickVoice, metronomeVoice, type ClickVoice } from './click'
import { countInTiming } from './playbackLogic'
import { outputLatency, pianoIfLoaded } from './piano'

/** Test hook: when the page defines this array, every note the app sounds is recorded in it. */
type NoteLog = { midi: number; staff: number; time: number }[]
const noteLog = (): NoteLog | undefined =>
  (globalThis as { __sheetmusikNotes?: NoteLog }).__sheetmusikNotes

/** Gap between pressing play and the first count-in click, so the first click is never late. */
const COUNT_IN_LEAD_SEC = 0.05

interface ActiveCountIn {
  voice: ClickVoice
  /** Audio-context time of the first click. */
  firstClick: number
  beatSec: number
  count: number
}

export type PlayerState = 'stopped' | 'playing' | 'paused'

export class Player {
  private readonly transport = Tone.getTransport()
  private readonly timeline: Timeline
  private factor = 1
  private loopRange: [number, number] | null = null
  state: PlayerState = 'stopped'
  private startedAt = 0
  private startTicks = 0
  private metronomeOn = false
  private accentOn = false
  private countInOn = false
  private silentStaff: 1 | 2 | null = null
  private counting: ActiveCountIn | null = null
  onStateChange: (s: PlayerState) => void = () => {}
  onEnded: () => void = () => {}

  constructor(timeline: Timeline) {
    this.timeline = timeline
    const tr = this.transport
    tr.stop()
    tr.cancel(0)
    tr.loop = false
    tr.PPQ = PPQ
    tr.bpm.value = tempoAt(timeline.tempos, 0)
    this.schedule()
  }

  private schedule(): void {
    const tr = this.transport
    const t = this.timeline

    for (const n of t.notes) {
      const durTicks = qToTicks(n.offQ - n.onQ)
      tr.schedule(
        (time) => {
          // Hand practice: the user plays this staff, so the app stays silent for it.
          if (n.staff === this.silentStaff) return
          const piano = pianoIfLoaded()
          if (!piano) return
          noteLog()?.push({ midi: n.midi, staff: n.staff, time })
          const seconds = Tone.Ticks(durTicks).toSeconds()
          piano.triggerAttackRelease(
            Tone.Frequency(n.midi, 'midi').toFrequency(),
            seconds,
            time,
            0.7,
          )
        },
        `${qToTicks(n.onQ)}i`,
      )
    }

    // Metronome: a click on every beat, sounding only while switched on (read when each beat fires).
    for (const beat of allBeats(t)) {
      tr.schedule(
        (time) => {
          if (this.metronomeOn) metronomeVoice().click(time, this.accentOn && beat.downbeat)
        },
        `${qToTicks(beat.q)}i`,
      )
    }

    // Re-assert the tempo at every bar start and tempo change, so seeks and loop wraps
    // always run at the right tempo.
    const points = new Set([...t.bars.map((b) => b.startQ), ...t.tempos.map((p) => p.atQ)])
    for (const q of points) {
      tr.schedule(
        (time) => tr.bpm.setValueAtTime(tempoAt(t.tempos, q) * this.factor, time),
        `${qToTicks(q)}i`,
      )
    }

    tr.schedule(
      (time) => {
        if (this.loopRange) return
        Tone.getDraw().schedule(() => {
          if (this.loopRange || this.state !== 'playing') return
          this.halt()
          this.setState('stopped')
          this.onEnded()
        }, time)
      },
      `${qToTicks(t.endQ)}i`,
    )
  }

  private setState(s: PlayerState): void {
    this.state = s
    this.onStateChange(s)
  }

  private halt(): void {
    this.cancelCountIn()
    this.transport.pause()
    pianoIfLoaded()?.releaseAll()
  }

  /**
   * Silence a count-in and drop its pending Transport start. Tone ignores pause() before a scheduled
   * start, so the Transport is stopped (which cancels it) and the start position restored.
   */
  private cancelCountIn(): void {
    const c = this.counting
    if (!c) return
    this.counting = null
    c.voice.dispose()
    if (Tone.now() < this.startedAt) {
      this.transport.stop()
      this.transport.ticks = this.startTicks
    }
  }

  /** Start the Transport from its current position, after a count-in when that is switched on. */
  private start(withCountIn: boolean): void {
    const tr = this.transport
    const q = ticksToQ(tr.ticks)
    const qpm = tempoAt(this.timeline.tempos, q)
    tr.bpm.value = qpm * this.factor
    if (!withCountIn) {
      this.markStart()
      tr.start()
      return
    }
    const { count, beatQ } = countIn(this.timeline, q)
    const timing = countInTiming(Tone.now() + COUNT_IN_LEAD_SEC, count, beatQ, qpm, this.factor)
    const voice = createClickVoice('count-in')
    timing.clicks.forEach((time, i) => voice.click(time, this.accentOn && i === 0))
    this.counting = { voice, firstClick: timing.clicks[0], beatSec: timing.beatSec, count }
    this.startTicks = tr.ticks
    this.startedAt = timing.start
    tr.start(timing.start, `${this.startTicks}i`)
  }

  /**
   * The count-in beat being heard (1…N), 0 while waiting for the first click to be heard,
   * or null when not counting in.
   */
  countInBeat(): number | null {
    const c = this.counting
    if (!c || this.state !== 'playing') return null
    const heardAt = Tone.immediate() - outputLatency()
    if (heardAt >= this.startedAt) return null
    if (heardAt < c.firstClick) return 0
    return Math.min(c.count, Math.floor((heardAt - c.firstClick) / c.beatSec + 1e-6) + 1)
  }

  /** Current position in score quarter notes, as heard (compensated for output latency). */
  positionQ(): number {
    const tr = this.transport
    if (this.state !== 'playing') return ticksToQ(tr.ticks)
    const heardAt = Tone.immediate() - outputLatency()
    // Until the first scheduled sound is heard, we are at the start position. Asking Tone for a time
    // before the Transport started throws (on phones the output latency makes this common).
    if (heardAt <= this.startedAt) return ticksToQ(this.startTicks)
    try {
      return ticksToQ(Math.max(0, tr.getTicksAtTime(heardAt)))
    } catch {
      return ticksToQ(tr.ticks)
    }
  }

  /** Remember when (audio-context time) and where playback (re)started. */
  private markStart(): void {
    this.startedAt = Tone.now()
    this.startTicks = this.transport.ticks
  }

  /**
   * Jump to a position. Sounding notes are silenced; playback continues if playing.
   * During a count-in, the count-in restarts at the new position.
   */
  seek(q: number): void {
    const tr = this.transport
    const wasPlaying = this.state === 'playing'
    const wasCounting = this.countInBeat() !== null
    if (wasPlaying) this.halt()
    tr.ticks = qToTicks(q)
    tr.bpm.value = tempoAt(this.timeline.tempos, q) * this.factor
    if (wasPlaying) this.start(wasCounting)
  }

  play(fromQ?: number): void {
    if (this.state === 'playing') return
    if (fromQ !== undefined) this.transport.ticks = qToTicks(fromQ)
    this.start(this.countInOn)
    this.setState('playing')
  }

  /** Click on every beat while playing. Takes effect from the next beat. */
  setMetronome(on: boolean): void {
    this.metronomeOn = on
  }

  /** Accent beat 1 of each bar (metronome and count-in). */
  setAccent(on: boolean): void {
    this.accentOn = on
  }

  /**
   * Leave one staff silent (hand practice), or null to play everything. Takes effect from the next
   * note; notes of a newly silenced staff that are sounding now are released so that hand stops.
   */
  setSilentStaff(staff: 1 | 2 | null): void {
    if (staff === this.silentStaff) return
    this.silentStaff = staff
    const piano = pianoIfLoaded()
    if (staff === null || !piano || this.state !== 'playing') return
    const heardQ = this.positionQ()
    const scheduledQ = ticksToQ(this.transport.ticks)
    const now = Tone.now()
    for (const n of this.timeline.notes) {
      if (n.staff === staff && n.onQ <= scheduledQ && n.offQ > heardQ)
        piano.triggerRelease(Tone.Frequency(n.midi, 'midi').toFrequency(), now)
    }
  }

  /** Count in one bar each time playback starts. */
  setCountIn(on: boolean): void {
    this.countInOn = on
  }

  pause(): void {
    if (this.state !== 'playing') return
    this.halt()
    this.setState('paused')
  }

  /** Stop and park at a position (no sound). */
  stopAt(q: number): void {
    this.halt()
    this.transport.ticks = qToTicks(q)
    this.setState('stopped')
  }

  /** Tempo as a factor of the score tempo (1 = 100%). Applies immediately without changing position or pitch. */
  setTempoFactor(factor: number): void {
    this.factor = factor
    const q = ticksToQ(this.transport.ticks)
    this.transport.bpm.value = tempoAt(this.timeline.tempos, q) * factor
  }

  /** Loop [startQ, endQ), or null to play through. */
  setLoop(range: [number, number] | null): void {
    this.loopRange = range
    const tr = this.transport
    if (range) {
      tr.setLoopPoints(`${qToTicks(range[0])}i`, `${qToTicks(range[1])}i`)
      tr.loop = true
    } else {
      tr.loop = false
    }
  }

  dispose(): void {
    this.cancelCountIn()
    const tr = this.transport
    tr.stop()
    tr.cancel(0)
    tr.loop = false
    pianoIfLoaded()?.releaseAll()
    this.onStateChange = () => {}
    this.onEnded = () => {}
  }
}
