# Proposal

## Why

I want a piano practice tool for my Android phone, sitting on the piano's music stand. It should play a piece while showing the score and lighting up the keys being played. It should be able to label notes with their letter names, loop difficult bars, and slow down or speed up the tempo. Existing tools such as Songscription cover parts of this, but they are web-first, paywall export, and don't clearly offer bar looping or note-name labels. This is also a learning project.

Phase 1 builds the player on top of MusicXML, the standard sheet-music interchange format. Importing PDFs is the hardest and riskiest piece, so it is deferred to a separate change, which will produce MusicXML that this player consumes.

## What Changes

- New greenfield web app (PWA) that can be installed on Android and works offline.
- Import MusicXML files (`.musicxml`, `.xml`, `.mxl`) from the phone and keep them in an on-device library.
- Render the score as a single horizontally scrolling line of bars, sized for a phone in landscape.
- A toggle that labels every note with its letter name, respecting key signature and accidentals (e.g. `B♭`, `F♯`).
- Sampled-piano playback with play/pause, return to start, and starting from any tapped bar.
- Tempo control as a percentage of the score's tempo (e.g. 50%–150%), adjustable during playback.
- Loop a range of bars (select a start bar and an end bar); playback repeats seamlessly. This must work across time-signature changes (the reference piece moves through 4/4, 3/4, 7/8, 6/8, 12/8, and 9/8).
- An on-screen piano keyboard at the bottom that lights up the keys currently sounding. Left-hand and right-hand notes (bass and treble staves) get different colours, and the visible range follows the music.
- Currently playing notes are highlighted in the score, and the score auto-scrolls to keep the playhead visible.
- The screen stays awake during practice.

Out of scope for this change: PDF import (Phase 2), muting one hand or a metronome count-in (Phase 3), MIDI keyboard input, solfège names, editing scores, accounts, and syncing.

## Capabilities

### New Capabilities
- `score-library`: Importing MusicXML files and storing, listing, opening, and deleting them on the device.
- `score-view`: Rendering a score as a scrolling single line, note-name labels, highlighting playing notes, and following the playhead.
- `playback`: Audio playback of a score, including transport controls, tempo scaling, starting from a bar, and looping a range of bars.
- `piano-keyboard`: The on-screen keyboard that shows sounding notes by hand and follows the music's range.
- `app-shell`: An installable, offline-capable mobile web app with a landscape practice layout and screen wake lock.

### Modified Capabilities
<!-- None: greenfield project. -->

## Impact

- New codebase in `sheetmusik/` (no existing code).
- Dependencies: Verovio (WASM score engraving and timemap), Tone.js (Web Audio scheduling and sampler), piano samples (e.g. Salamander Grand, bundled for offline use), a PWA tooling plugin, and IndexedDB for storage.
- Target platform: Chrome on Android (latest). Desktop browsers are only used for development.
- The bundle size is dominated by the Verovio WASM (~several MB) and the piano samples. Both must be cached for offline use.
