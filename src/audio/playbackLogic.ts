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

export interface CountInTiming {
  /** Seconds between clicks. */
  beatSec: number
  /** Audio-context time of each click. */
  clicks: number[]
  /** Audio-context time the music starts: one beat after the last click. */
  start: number
}

/** Click and music-start times for a count-in of `count` beats of `beatQ` quarter notes, starting at `t0`. */
export function countInTiming(
  t0: number,
  count: number,
  beatQ: number,
  scoreQpm: number,
  factor: number,
): CountInTiming {
  const beatSec = (beatQ * 60) / (scoreQpm * factor)
  const clicks = Array.from({ length: count }, (_, i) => t0 + i * beatSec)
  return { beatSec, clicks, start: t0 + count * beatSec }
}

export type Hand = 'both' | 'right' | 'left'

/**
 * The staff the app leaves silent so the user can play it: right hand = upper staff (1),
 * left hand = lower staff (2). Only for two-staff scores; otherwise everything sounds.
 */
export function silentStaff(hand: Hand, staffCount: number): 1 | 2 | null {
  if (staffCount !== 2) return null
  return hand === 'right' ? 1 : hand === 'left' ? 2 : null
}

/** Next mode when the hand control is tapped: both → right → left → both. */
export const nextHand = (hand: Hand): Hand =>
  hand === 'both' ? 'right' : hand === 'right' ? 'left' : 'both'
