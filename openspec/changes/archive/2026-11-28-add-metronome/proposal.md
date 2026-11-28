# Proposal

## Why

When I practise along with the player, I need a steady beat. I also need a count before the music starts, so my hands are ready on the first note instead of chasing it. That matters most when starting mid-piece from a looped bar range, at a slowed-down tempo. The Phase 1 proposal (`add-practice-player`) deferred the metronome and count-in to Phase 3. Now that playback, tempo, and looping work on the phone, they are the next most useful practice aid.

## What Changes

- A **metronome**: a short click on every beat while the score plays. It follows the time signature, including mid-piece changes (the reference piece moves through 4/4, 3/4, and 7/8), the tempo percentage, and loops.
- A **count-in**: one bar of clicks in the meter and tempo of the bar where playback starts (e.g. 1-2-3-4 in 4/4). After it, the music starts. With the count-in off, play starts immediately, as it does today.
- An **accent** option: beat 1 of every bar gets a higher, louder click. It applies to both the count-in and the metronome.
- Beats are counted in the time signature's lower number: 4/4 → 4 clicks, 3/4 → 3, 6/8 → 6, 7/8 → 7, 2/2 → 2.
- During the count-in, a large beat number (1, 2, 3, 4…) is shown over the score. The cursor waits at the start position, and pausing cancels the count-in.
- With a loop on, the count-in plays only before the first pass, not on every wrap.
- Three toggles in the control bar (metronome, count-in, accent). They are saved per score with the other practice settings and default to off.
- The click sound is synthesised, so there is nothing extra to download and it works offline. Its volume is fixed.

Out of scope: a metronome volume control, choosing different click sounds, metronome-only mode (clicks without the piano), a custom beat grouping for compound or irregular meters (e.g. 6/8 counted in 2 or 7/8 as 2+2+3), tap tempo, and a count-in longer than one bar.

## Capabilities

### New Capabilities
- `metronome`: Beat clicks during playback, the pre-roll count-in, the downbeat accent, how beats are derived from the time signature, and the per-score metronome settings.

### Modified Capabilities
<!-- None. The playback, score-view and score-library capabilities are introduced by the still-open
     `add-practice-player` change and are not yet in openspec/specs/. This change adds behaviour
     around playback in its own capability rather than modifying them. -->

## Impact

- `src/score/timeline.ts`: read time signatures (MEI `meterSig` count/unit) and attach them to each bar.
- `src/audio/`: a new click synth and beat scheduling on the Tone.js Transport. `Player.play()` gains an optional count-in that delays the Transport start, and `positionQ()` must report the start position during the count-in.
- `src/library/db.ts`: `PracticeSettings` gains `metronome`, `countIn`, and `accent`. Records saved before this change read them as off.
- `src/ui/`: control bar toggles and a count-in overlay in the practice screen.
- No new dependencies, no new assets, no change to the offline precache.
- Depends on `add-practice-player`, which is implemented but still open for on-device checks.
