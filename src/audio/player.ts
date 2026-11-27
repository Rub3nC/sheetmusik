// Plays a Timeline on the Tone.js Transport. Transport ticks = score position (PPQ per quarter note),
// so tempo scaling is a bpm change and looping uses the Transport's native, gapless loop.
import * as Tone from 'tone'
import { PPQ, qToTicks, tempoAt, ticksToQ } from '../score/time'
import type { Timeline } from '../score/timeline'
import { outputLatency, pianoIfLoaded } from './piano'

export type PlayerState = 'stopped' | 'playing' | 'paused'

export class Player {
  private readonly transport = Tone.getTransport()
  private readonly timeline: Timeline
  private factor = 1
  private loopRange: [number, number] | null = null
  state: PlayerState = 'stopped'
  private startedAt = 0
  private startTicks = 0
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
          const piano = pianoIfLoaded()
          if (!piano) return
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
    this.transport.pause()
    pianoIfLoaded()?.releaseAll()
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

  /** Jump to a position. Sounding notes are silenced; playback continues if playing. */
  seek(q: number): void {
    const tr = this.transport
    const wasPlaying = this.state === 'playing'
    if (wasPlaying) this.halt()
    tr.ticks = qToTicks(q)
    tr.bpm.value = tempoAt(this.timeline.tempos, q) * this.factor
    if (wasPlaying) {
      this.markStart()
      tr.start()
    }
  }

  play(fromQ?: number): void {
    if (this.state === 'playing') return
    if (fromQ !== undefined) this.transport.ticks = qToTicks(fromQ)
    this.transport.bpm.value =
      tempoAt(this.timeline.tempos, ticksToQ(this.transport.ticks)) * this.factor
    this.markStart()
    this.transport.start()
    this.setState('playing')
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
    const tr = this.transport
    tr.stop()
    tr.cancel(0)
    tr.loop = false
    pianoIfLoaded()?.releaseAll()
    this.onStateChange = () => {}
    this.onEnded = () => {}
  }
}
