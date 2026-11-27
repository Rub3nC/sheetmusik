// Pure playback rules (no audio), so they can be unit tested.
import { clamp } from '../score/time'
import type { Timeline } from '../score/timeline'

export const TEMPO_MIN = 25
export const TEMPO_MAX = 200
export const TEMPO_STEP = 5

export function clampTempoPct(pct: number): number {
  return clamp(Math.round(pct / TEMPO_STEP) * TEMPO_STEP, TEMPO_MIN, TEMPO_MAX)
}

export interface LoopRange {
  startBar: number
  endBar: number
}

export function loopQ(t: Timeline, loop: LoopRange): [number, number] {
  const a = Math.min(loop.startBar, loop.endBar)
  const b = Math.max(loop.startBar, loop.endBar)
  return [t.bars[a].startQ, t.bars[b].endQ]
}

/** Where "return to start" goes: loop start if looping, else the selected bar, else bar 1. */
export function returnPositionQ(
  t: Timeline,
  loop: LoopRange | null,
  loopEnabled: boolean,
  startBar: number | null,
): number {
  if (loop && loopEnabled) return loopQ(t, loop)[0]
  if (startBar !== null) return t.bars[startBar].startQ
  return t.bars[0]?.startQ ?? 0
}

/**
 * Position to begin playing from. With looping on, a fresh start begins at the loop start;
 * resuming from pause continues in place if inside the loop. Without a loop, play from the current position.
 */
export function playFromQ(
  t: Timeline,
  currentQ: number,
  loop: LoopRange | null,
  loopEnabled: boolean,
  resuming = false,
): number {
  if (loop && loopEnabled) {
    const [a, b] = loopQ(t, loop)
    if (!resuming || currentQ < a || currentQ >= b) return a
  }
  if (currentQ >= t.endQ) return t.bars[0]?.startQ ?? 0
  return currentQ
}

/** Score tempo × factor, as shown to the user (quarter notes per minute, rounded). */
export function displayedBpm(scoreQpm: number, tempoPct: number): number {
  return Math.round((scoreQpm * tempoPct) / 100)
}
