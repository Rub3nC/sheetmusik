// One shared sampled piano for the whole app, plus audio unlocking on the first user gesture.
import * as Tone from 'tone'

const SAMPLE_NOTES = [
  'A0',
  'C1',
  'D#1',
  'F#1',
  'A1',
  'C2',
  'D#2',
  'F#2',
  'A2',
  'C3',
  'D#3',
  'F#3',
  'A3',
  'C4',
  'D#4',
  'F#4',
  'A4',
  'C5',
  'D#5',
  'F#5',
  'A5',
  'C6',
  'D#6',
  'F#6',
  'A6',
  'C7',
  'D#7',
  'F#7',
  'A7',
  'C8',
]

let sampler: Tone.Sampler | null = null
let loadPromise: Promise<Tone.Sampler> | null = null

/** Starts loading the piano samples (idempotent). Resolves when every sample is decoded. */
export function loadPiano(): Promise<Tone.Sampler> {
  loadPromise ??= new Promise((resolve, reject) => {
    const urls = Object.fromEntries(SAMPLE_NOTES.map((n) => [n, `${n.replace('#', 's')}.mp3`]))
    sampler = new Tone.Sampler({
      urls,
      baseUrl: `${import.meta.env.BASE_URL}samples/salamander/`,
      release: 1,
      onload: () => resolve(sampler!),
      onerror: (e) => {
        loadPromise = null
        reject(e)
      },
    }).toDestination()
  })
  return loadPromise
}

export function pianoIfLoaded(): Tone.Sampler | null {
  return sampler && sampler.loaded ? sampler : null
}

let unlocked = false

/** Resume the AudioContext on the first tap anywhere, so the first press of play sounds immediately. */
export function unlockAudioOnFirstGesture(): void {
  if (unlocked) return
  const unlock = () => {
    unlocked = true
    void Tone.start()
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
  }
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
}

/** Seconds between scheduling a sound and hearing it (Android often 50–150 ms). */
export function outputLatency(): number {
  const ctx = Tone.getContext().rawContext as AudioContext
  return (ctx.outputLatency || 0) + (ctx.baseLatency || 0)
}
