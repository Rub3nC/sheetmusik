# Design

## Context

Requirements are in `specs/metronome/spec.md`; motivation is in `proposal.md`. This builds on the `add-practice-player` design (D3 timeline, D4 audio, D5 visual sync), which is in place:

- **`Player`** (`src/audio/player.ts`) puts the whole score on the Tone.js Transport once, at construction. Transport ticks are the score position (PPQ 192), so tempo is just `bpm = scoreQpm × factor`. Looping uses the native Transport loop. The tempo is re-asserted at every bar start.
- **`positionQ()`** reports the heard position (`now − outputLatency`). It returns the start position until `startedAt` has been heard. That guard came from the phone bug where `getTicksAtTime` threw for times before the start.
- **`PracticeScreen`'s rAF loop** treats `player.state === 'playing'` as "highlight notes and keys at `positionQ()`". Tapping a bar while playing calls `player.seek()`.
- **`Bar`** (`src/score/timeline.ts`) has `startQ`/`endQ` but no meter. Verovio's MEI carries meters as `<meterSig count unit>` elements in document order: one in the initial `scoreDef`/`staffDef`, then one before each `<measure>` where the meter changes. This was confirmed on the `meter-changes` and `marriage-damour-1-4` fixtures (4/4 → 3/4 → 7/8).
- **Transport ticks cannot go negative**, so a count-in cannot be modelled as score time before bar 1.

## Goals / Non-Goals

**Goals:**
- Sample-accurate clicks. They share the audio clock with the piano, so they never drift from the notes, including across loop wraps and tempo changes.
- The count-in leads into the music with exactly one beat's gap at the current tempo, also on a phone with 100–300 ms output latency.
- No change in behaviour or timing when all three switches are off.

**Non-Goals:**
- Beat grouping for compound or irregular meters (6/8 in 2, 7/8 as 2+2+3).
- Metronome volume, click sound choice, metronome-only mode.
- Following tempo changes the user makes during the count-in. The count-in runs at the tempo in force when play was pressed, and a new tempo applies once the music starts.

## Decisions

### M1. Meter on every bar, beats as a pure function

`buildTimeline` parses `meterSig` elements and `measure` elements in document order. Each bar takes the most recent meter, or 4/4 when there is none. `Bar` gains `meter: { count, unit }`.

A pure `beatsOf(bar, isFirst)` in `src/score/beats.ts` returns `{ q, downbeat }[]`, where the beat length is `4 / unit` quarter notes:
- A full bar has beats from `startQ` every beat length, with the first one marked as the downbeat.
- An **incomplete first bar** (a pickup, shorter than `count × beatLen`) has its beats aligned to the bar's *end*, and none of them is a downbeat. That matches how a pickup is counted (a one-beat pickup in 4/4 falls on beat 4).
- Other incomplete bars, such as the second half of a split repeat, are aligned to their start. This keeps the rule simple.

`countIn(timeline, q)` returns the count-in for a start position: `{ count, beatQ }`, taken from the bar containing `q`. These two functions hold all the counting rules and are unit tested without audio.

Alternative: Verovio's timemap has no beat information, and `getTimesForElement` is unreliable (D2 in the earlier design). Reading the MEI follows the same approach already used for ties and staves.

### M2. Metronome clicks live on the Transport, gated by flags

At construction, `Player` schedules one Transport event per beat of every bar, next to the notes (`tr.schedule(cb, ticks)`). The callback reads `this.metronomeOn` and `this.accentOn` when it fires, and either triggers the click voice or does nothing. So:
- Loops, seeks and tempo changes work automatically, because the clicks are score events just like the notes.
- Toggling takes effect from the next beat, with no rescheduling.
- When the metronome is off, the cost is one cheap callback per beat.

Alternatives: `scheduleRepeat` would need one repeat per meter region and re-planning on loop and seek. Rescheduling on every toggle would have to cancel and re-add events, and risk doubled clicks at the toggle point.

### M3. Click voice: one synthesised woodblock-style click

`src/audio/click.ts` creates one short percussive voice that goes straight to the destination at a fixed gain. The starting point is a `Tone.Synth` with a triangle oscillator and envelope attack 0.001 s, decay about 0.04 s and no sustain. The normal click is around 1.3 kHz at about −8 dB, and the accented click around 2 kHz at about −2 dB. A `MembraneSynth` or filtered noise burst can replace it if it doesn't sound like a woodblock, without changing the interface: `click(time, accented)`.

The voice is created lazily on the first audio unlock, like the piano. It needs no assets, so nothing changes in the PWA precache. The final levels are tuned by ear on the phone (see tasks).

### M4. Count-in: start the Transport in the future

The count-in is *not* on the Transport. When `play()` is called with the count-in on:
1. Compute `beatSec = beatQ × 60 / (tempoAt(q) × factor)`. Let `t0 = Tone.now() + small lead`, and let the music start at `tStart = t0 + count × beatSec`.
2. Schedule the count-in clicks at `t0 + i × beatSec` on a **count-in voice created for this count-in**, with the first click accented when the accent is on.
3. Call `transport.start(tStart)` with the ticks already set to the start position.
4. Set `markStart` to `startedAt = tStart`.

The existing guard then makes `positionQ()` return the start position until the music is heard, so the cursor and keys wait without any extra logic.

**Cancelling** (pause, seek, leaving the view): the count-in voice is disposed, which silences any clicks it hasn't played yet. A Transport start that is scheduled in the future survives a later `pause()` in Tone's state timeline, so the Transport is stopped with `transport.stop()`. The tick position is then restored to the start, because `stop()` resets the ticks to 0.

The count-in runs whenever playback starts (play from stopped or paused). Loop wraps never call `play()`, so the spec's "only before the first pass" holds by construction.

Alternatives:
- Offsetting the whole Transport by one bar (score position = ticks − pre-roll) would let the count-in run on the Transport. But it changes every `qToTicks` call, the loop points and the tempo points, which is a broad and risky change to code that already works on the device.
- Counting in using the bar before the start position would need bar 1 to be preceded by negative time.

### M5. Player state during the count-in

`PlayerState` stays `'playing'` during the count-in. The control bar shows Pause, and pause and seek work as usual. A new `countInBeat(): number | null` returns the beat being *heard*, from 1 to N, using the same `now − outputLatency` reference as `positionQ()`. It returns null otherwise.

`PracticeScreen`'s frame loop uses it in two ways:
- It drives the overlay, which is updated only when the beat changes.
- It counts as "not sounding": `setActive`/`setSounding` are given nothing while `countInBeat() !== null`, so the notes at the start position don't light up early.

`seek()` while counting in cancels the count-in and starts a new one at the new position (spec: "Tapping a bar during the count-in").

Alternative: a separate `'counting'` state would need changes to every `state === 'playing'` check in the UI, for no visible difference.

### M6. Settings and UI

`PracticeSettings` gains `metronome`, `countIn` and `accent`, all booleans that default to false. Records saved before this change don't have these fields. `PracticeScreen` already reads settings as `{ ...DEFAULT_SETTINGS, ...record.settings }`, which is how `zoom` was added, so missing fields come out as off. A `db` test locks that in for an old record.

The control bar gets one "metronome" group of three toggle buttons with `aria-pressed`, such as `𝅘𝅥 tick`, `1-2-3-4` and `>`. They are 44 px targets, like the other controls. The control bar is already crowded in landscape, so the group may sit behind a single metronome button with a small popover if the buttons don't fit at 851 px wide. That is decided during implementation by checking the Pixel 7 landscape screenshot.

The overlay is a large semi-transparent number centred over `.score-area`, with `pointer-events: none`.

## Risks / Trade-offs

- **Tone's future `start()` in its state timeline.** Pause during a count-in might still let the Transport start later. → M4 uses `stop()` plus restoring the ticks on cancel. A browser test pauses mid-count-in and asserts that no note highlights or position change happen two seconds later.
- **Count-in clicks and music share one clock but use two schedulers.** The count-in uses the context time and the music uses the Transport. → Both use the same `AudioContext` time base. `transport.start(tStart)` is sample-accurate to the scheduled time, and a unit test checks the arithmetic (`tStart = t0 + count × beatSec`).
- **Clicks masking or clashing with the piano at the same instant.** → The click has a high pitch and is very short. Its level is tuned on the device, and it is fixed rather than user-adjustable for now (proposal: out of scope).
- **Many scheduled events for long scores.** A 200-bar piece in 4/4 adds about 800 Transport events next to the notes. → That is negligible next to the note events already scheduled.
- **Overlay timing on the phone.** → It uses the same latency compensation as the cursor, which was already verified to be in sync on the device.
- **Control bar crowding** → the popover fallback in M6.

## Migration Plan

Merging settings with the defaults on read makes existing library records work unchanged. There is no IndexedDB version bump and no data migration. To roll back, revert the change. Saved records that contain the extra boolean fields are ignored by the old code.
