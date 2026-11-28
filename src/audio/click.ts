// Synthesised metronome click: a short, high, woodblock-like tick. No samples, so it works offline.
import * as Tone from 'tone'

/** Pitch and loudness of the normal and accented (beat 1) clicks. Tuned by ear on the phone. */
const NORMAL = { hz: 1320, velocity: 0.5 }
const ACCENT = { hz: 2000, velocity: 1 }
const VOLUME_DB = -4

export interface ClickVoice {
  /** Sound one click at audio-context time `time`. */
  click(time: number, accented: boolean): void
  /** Silence the voice, including clicks scheduled but not yet played. */
  dispose(): void
}

/** Test hook: when the page defines this array, every click is recorded in it. */
type ClickLog = { time: number; accented: boolean; source: string }[]
const log = (): ClickLog | undefined =>
  (globalThis as { __sheetmusikClicks?: ClickLog }).__sheetmusikClicks

export function createClickVoice(source = 'metronome'): ClickVoice {
  const synth = new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.01 },
    volume: VOLUME_DB,
  }).toDestination()
  return {
    click(time, accented) {
      const { hz, velocity } = accented ? ACCENT : NORMAL
      synth.triggerAttackRelease(hz, 0.03, time, velocity)
      log()?.push({ time, accented, source })
    },
    dispose() {
      synth.disconnect()
      synth.dispose()
    },
  }
}

let shared: ClickVoice | null = null

/** The metronome's voice, shared by every score (created on first use). */
export function metronomeVoice(): ClickVoice {
  shared ??= createClickVoice()
  return shared
}
