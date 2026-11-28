# Tasks

## 1. Meters and beats

- [x] 1.1 Parse time signatures from the MEI (`meterSig` count/unit, applied to the following measures, defaulting to 4/4) and add `meter` to every `Bar` in `buildTimeline`. Verify a timeline test: `meter-changes` gives 4/4, 7/8, 12/8 and `marriage-damour-1-4` gives 4/4, 4/4, 3/4, 7/8
- [x] 1.2 Add two fixtures: `pickup.musicxml` (4/4 with a one-beat pickup) and `no-meter.musicxml` (no `<time>` element). Verify both load and the timeline test asserts a 1-beat first bar and a 4/4 default
- [x] 1.3 Implement `beatsOf(bar, isFirst)` and `countIn(timeline, q)` in `src/score/beats.ts` (design M1). Verify unit tests cover 4/4, 3/4, 2/2, 6/8 and 7/8 beat counts and positions; downbeat marking; the end-aligned pickup with no downbeat; a start-aligned incomplete later bar; and the count-in for a position mid-bar, in a 7/8 bar and at a pickup (4 clicks)

## 2. Click sound and metronome scheduling

- [x] 2.1 Add the click voice in `src/audio/click.ts` (design M3), created on audio unlock, exposing `click(time, accented)` and a disposable per-count-in voice. Verify `npm run build` passes and there are no new files in the precache list
- [x] 2.2 Schedule a Transport event per beat in `Player` and add `setMetronome(on)` / `setAccent(on)` flags read when each event fires (design M2). Verify with a browser check in `scripts/smoke.mjs` that instruments the click voice: 4 calls per 4/4 bar while on, none while off, an accent only on downbeats, and no doubled call at a loop wrap

## 3. Count-in

- [x] 3.1 Add the pure count-in timing helper (`beatSec`, click times, `tStart` from `t0`, count, beat value, tempo and factor). Verify a unit test: 4/4 at 100 qpm and 100% gives clicks 0.6 s apart and `tStart = t0 + 2.4 s`, and 50% doubles both
- [x] 3.2 Implement the count-in in `Player.play()` (future `transport.start(tStart)`, `startedAt = tStart`) and `countInBeat()` with latency compensation (design M4, M5). Verify in the smoke test, under the emulated 0.25 s output latency, that the cursor stays at the start and no keys light during the count-in, that the overlay shows 1–4 in order, and that the first highlight appears after the count-in
- [x] 3.3 Implement cancelling: pause disposes the count-in voice and stops the Transport with the ticks restored; `seek()` during the count-in restarts it at the new position. Verify a smoke step that pauses on beat 2 and asserts no highlights or position change 2 s later, and a step that taps another bar during the count-in and asserts playback begins there
- [x] 3.4 Confirm that loop wraps never count in and that resuming from pause counts in again. Verify a smoke step with loop 2–3 and the count-in on: one count-in, then at least one wrap with no overlay shown

## 4. Settings and controls

- [x] 4.1 Add `metronome`, `countIn` and `accent` (default false) to `PracticeSettings` and `DEFAULT_SETTINGS`. Verify a `db` test that a record saved without these fields opens with all three off, merged as `PracticeScreen` does
- [x] 4.2 Add the three toggles to the control bar with `aria-pressed` and 44 px targets, wired to the player and to settings persistence. Use the popover fallback if they don't fit (design M6). Verify the smoke test toggles each one, the Pixel 7 landscape screenshot shows no overflow, and the persistence step restores them after a reload
- [x] 4.3 Add the count-in overlay (large number centred over the score, `pointer-events: none`), driven from the rAF loop only when the beat changes. Verify it in the 3.2 smoke assertions and the screenshot
- [x] 4.4 Update `README.md`'s feature list with the metronome, count-in and accent. Verify the README describes the three switches

## 5. Integration

- [x] 5.1 Run `npm run lint`, `npm run format:check`, `npm test`, `npm run e2e` and `openspec validate add-metronome --strict`. Verify all pass, including the existing smoke, follow and offline checks unchanged
- [ ] 5.2 On the phone, tune the click levels and pitch by ear so the clicks are clearly audible over the piano without being harsh (design M3). Check by ear that the count-in leads into the first note one beat later and that the metronome stays in time over a looped passage at 50% and 150%. Verify by confirming with the user — *On-device timing checked (2026-11-28): count-in overlay 1–4 every 0.6 s at 100% and 0.923 s at 65%, first notes exactly four beats after "1", no keys lit during the count, accents on beat 1, 0 audio underruns. Listening check pending.*
