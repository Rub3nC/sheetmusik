# Design

## Context

This is a greenfield project with no existing code. The only target is Chrome on Android, installed as a PWA and used offline on a phone in landscape (see proposal.md, Why). Input is MusicXML. A later change (Phase 2) will turn exported PDFs into MusicXML, so this player must treat MusicXML as its only input contract.

The reference piece (*Marriage d'Amour*, two staves, B♭ major) is a good stress test for the requirements:
- 2-flat key signature
- frequent time-signature changes (4/4, 3/4, 7/8, 6/8, 12/8, 9/8)
- 16th-note runs
- ties, chords, and carried accidentals

## Goals / Non-Goals

**Goals:**
- One internal **timeline** model that drives audio, score highlighting, keyboard lighting, and looping, so they can't drift apart.
- Keep score time (quarter-note positions) separate from wall-clock time, so tempo scaling and looping are simple arithmetic.
- Keep the score rendering static once laid out. Toggles and highlights are CSS/DOM changes, not re-renders.

**Non-Goals:**
- Sustain-pedal playback. Pedal markings are ignored in Phase 1, so playback will sound drier than the written piece.
- Playing repeats and voltas (1st/2nd endings) in order. Phase 1 plays bars in written order. Repeat expansion is a follow-up.
- Dynamics and articulation in audio (all notes at one velocity).
- Supporting browsers other than Chrome on Android, or desktop as a target.

## Decisions

### D1. Stack: Vite + TypeScript + React
The UI is small (library list, control bar, two canvases of content); the heavy parts (SVG score, audio, keyboard) are imperative modules wrapped by thin React components. React was chosen for familiarity and transferable learning value.
*Alternatives:* Svelte (lighter, also fine) or vanilla TS (fewer abstractions, but more plumbing for UI state). The framework barely touches the core modules, so switching later is cheap.

### D2. Verovio (WASM) for engraving and timing
Verovio loads MusicXML (and `.mxl` via its zip loader) and renders SVG in which every note and measure has a stable ID. It also produces:
- **A timemap:** note on/off times, with both quarter-note positions (`qstamp`) and milliseconds, plus measure boundaries and tempo.
- **Per-note attributes**, read with `getElementAttr`: `pname`, `oct`, `accid`, and `accid.ges`. The last one is the accidental implied by the key signature or carried through the bar, which makes correct labels like `B♭` straightforward.

Settings: `breaks: "none"` gives the required single-line layout, and `mnumInterval: 1` numbers every bar. Verovio runs in a **Web Worker** so loading and layout don't block the UI.
*Alternative:* OpenSheetMusicDisplay. It renders well, but has no equivalent timemap: we would rebuild note↔time mapping by walking its cursor, and its playback add-on is not open source. Rejected.

### D3. Timeline model (the core)
After loading, build an immutable `Timeline` from the timemap plus note attributes:

```
NoteEvent { id, midi, label ("B♭"), staff (1|2), onQ, offQ }   // quarter-note units
Bar       { number, measureId, startQ, endQ }
TempoMap  [ { atQ, qpm } ]                                     // from score; default 100 qpm
```

- All playback logic works in **score quarter-notes (Q)**. Converting to seconds uses the tempo map × user factor.
- Bars come straight from timemap measure boundaries, so 7/8 and 12/8 bars have their true lengths and loops across meter changes are automatically correct.
- **Ties** are merged here: a note tied to the next one becomes one event with the combined `offQ`.
- **Staff** comes from the note's enclosing staff in the SVG/MEI. Upper staff = right hand, lower = left hand.
- Labels: `pname` uppercased, plus `♭`/`♯` from `accid` or `accid.ges`. A natural cancels the key-signature accidental. Labels use written pitch, which equals sounding pitch for piano.

**Spike findings (Verovio 6.4.1, task 2.3).** Two of these change the approach above:
- **Accidentals:** `getElementAttr(noteId)` returns only `pname`, `oct`, and `dur`. `accid`/`accid.ges` are child elements in MEI, not attributes, so they are not exposed there. `getMIDIValuesForElement(noteId).pitch` *is* the sounding MIDI pitch, with key signature, explicit and carried accidentals already applied. **Labels are therefore computed as `alter = midi − naturalMidi(pname, oct)`** (−1 → `♭`, +1 → `♯`, ±2 → double). This one rule covers all three label scenarios.
- **Timemap:** `renderToTimemap({ includeMeasures: true })` returns entries with `qstamp` (quarter notes), `tstamp` (ms), `on`/`off` note ids, `measureOn` (the SVG measure id), and `tempo` when it changes. The last entry marks the end of the score. Bars are taken from the `measureOn` qstamps.
- **Ties are NOT merged** in the timemap: both tied notes appear with their own on/off times. The MEI from `getMEI()` contains `<tie startid="#a" endid="#b">`, and the timeline merges those chains (extending the first note's `offQ`, dropping the continuation notes' attacks while keeping their ids mapped for highlighting).
- **Default tempo:** with no tempo marking, the timemap reports `tempo: 120`, not our 100. Tempo markings appear in MEI as `<tempo … midi.bpm="…">`. If the MEI has no `midi.bpm`, the timeline ignores the timemap tempo and uses 100 qpm.
- **Staff:** not in the timemap or the attributes. The MEI nests notes as `measure > staff[n] > layer > (chord >) note`, so the timeline scans the MEI to map note id → staff `n`.
- `getTimesForElement` returned inconsistent fractions in this version, so it is not used.
- **MXL:** `loadZipDataBuffer` works, but needs an exact `ArrayBuffer` (in Node, slice the Buffer's backing store). Invalid input makes `loadData` return `false`, with errors written to the console.
- IDs are regenerated on every load, but the timemap, SVG, and MEI from the same load share them.

### D4. Audio: Tone.js Transport + Sampler
- Each `NoteEvent` is scheduled on the Tone Transport at ticks derived from `onQ` (PPQ-based). This makes Transport position equal score position.
- **Tempo scaling** sets `Transport.bpm = scoreQpm × factor`. It changes live, keeps the position, and leaves pitch untouched.
- Tempo changes written in the score are scheduled as Transport events at their positions.
- **Looping** uses Transport's native `loop`, `loopStart`, and `loopEnd`, set to the bar boundaries in ticks. That gives sample-accurate, gapless wrapping. At the wrap, re-apply the tempo in effect at the loop start.
- Pause, stop, and seek call `releaseAll()` on the sampler.
- **Sampler:** Salamander Grand Piano, a sample about every minor third across the range (≈30 files, compressed). Bundled with the app and precached for offline use.

*Alternative:* hand-rolled Web Audio scheduling. More to learn, more bugs. Tone is used only for its Transport and Sampler, so it could be replaced later if desired.

### D5. Visual sync: animation-frame polling and diffing
- A `requestAnimationFrame` loop reads the Transport position, converts it to Q, and finds the active `NoteEvent`s. For that it uses a binary search over the events sorted by `onQ`, plus an interval check.
- It compares the result with the previous frame's set and toggles CSS classes on the note SVG elements and the keyboard keys.
- The visual position is compensated by the audio output latency (`context.lookAhead` plus output latency), so highlights line up with what you hear.

Polling and diffing (instead of scheduling a callback per note) is naturally correct after seeks, pauses, loop wraps, and tempo changes. Every frame simply derives "what should be lit now".

*Alternative:* `Tone.Draw` callbacks per note. They fire at the right time, but leave stale state after a seek or loop wrap and need cleanup logic. Rejected.

### D6. Note-name labels as an SVG overlay
- After rendering, a `<text>` label is created for each note in an overlay group, placed using the notehead's bounding box (offset to the right of the notehead, or above it when chord noteheads would collide).
- The toggle flips one class on the score root (`.show-names`), so there is no re-render or re-layout.
- The keyboard reuses the same `label` strings, so the score and the keys always agree.

*Alternative:* inject the names into the MusicXML as lyrics so Verovio lays them out. The positions would be cleaner, but toggling would need a re-render and chords would collide. Rejected for Phase 1.

### D7. Keyboard: custom SVG component with a moving viewport
- A model of all 88 keys is drawn in SVG, inside a clipped viewport.
- The viewport has a target range: the lowest and highest pitches in roughly the next 2 bars plus a margin, with at least 2 octaves shown. It eases towards that range with a CSS transform.
- If the notes in that window span more than the default width, the viewport scales down (narrower keys).
- Right-hand and left-hand use separate classes and colours. A key pressed by both hands shows split fill.

### D8. Score scrolling and bar selection
- The score sits in a horizontal scroll container.
- **Auto-follow** sets `scrollLeft` from the x position of the current bar's measure element, cached after layout.
- A user `pointerdown` or `scroll` that our code didn't trigger turns follow off and shows a "follow" button.
- Taps on the score are hit-tested against the cached x-ranges of the measures, giving a bar number.
- **Loop selection:** a "Loop" mode in the control bar. The first tap sets the start bar and the second tap the end bar. Tapping again in that mode resets the range.

### D9. Storage: IndexedDB
Uses the `idb` library. One object store, `scores`, with records shaped like:

`{ id, title, fileName, kind: "xml"|"mxl", data: string|ArrayBuffer, importedAt, lastOpenedAt, settings: { tempoPct, loop: {startBar,endBar,enabled}|null, showNames } }`

- The original file is stored, not derived data. The timeline is rebuilt on open, which is cheap and avoids stale caches when the parsing code changes.
- Settings are written with a short debounce as they change.

### D10. PWA shell
- `vite-plugin-pwa` with Workbox precaching the app, Verovio WASM, and piano samples.
- Manifest: `display: "fullscreen"` and `orientation: "landscape"`.
- Screen Wake Lock is requested when entering the practice view and re-requested on `visibilitychange`, because Android releases it when the app goes to the background.
- The `AudioContext` is resumed on the first user gesture, and samples start loading when a score opens.

### D11. Testing approach
- **Unit tests (Vitest)** for timeline building and labelling, run against small hand-written MusicXML fixtures. Fixtures cover:
  - key-signature flats
  - naturals
  - accidentals carried through the bar
  - ties
  - meter changes (4/4 → 7/8 → 12/8)
  - a tempo marking and the default when there is none

  Verovio's WASM runs in Node for these tests.
- **Loop and tempo maths** (bar to ticks, Q to seconds) are pure functions with their own tests.
- **On-device checks:**
  - `vite --host` plus `adb reverse tcp:5173 tcp:5173`, so the phone loads `localhost`. A secure context is needed for the service worker and Wake Lock.
  - Chrome remote debugging via `chrome://inspect`.
- **Fixture of the reference piece:** the first 4 bars of *Marriage d'Amour* hand-transcribed as a MusicXML fixture. It is the acceptance piece for Phase 1, and the expected output for Phase 2's PDF importer.

## Risks / Trade-offs

- **[Verovio may not merge ties, or may not expose staff cleanly in the timemap]** → The timeline builder reads tie and staff information from the MEI/SVG structure, with fixture tests for both. Spike this before building the timeline (tasks 2.3).
- **[Verovio WASM size (~7–10 MB) and slow first load on a phone]** → Precached by the service worker after the first visit. A loading state is shown, and Verovio runs in a Worker so the UI stays responsive.
- **[Audio latency on Android (often 50–150 ms) makes highlights look early]** → Visuals are offset by the measured `outputLatency`/`baseLatency`. A manual "visual offset" setting is available if it's still off.
- **[Very long single-line SVGs (hundreds of bars) may be slow to scroll on a phone]** → Acceptable for typical piano pieces (< 150 bars). If needed, measures outside the viewport can be hidden with `content-visibility`, or rendering can be split into chunks.
- **[Labels may overlap in dense chords or 16th runs]** → A simple collision nudge (stack vertically for chords). The toggle lets the user turn labels off. Better layout is a follow-up.
- **[No pedal, so a pedal-heavy piece sounds choppy]** → An accepted Phase 1 non-goal. A simple pedal follow-up can read `<pedal>` markings from the score.
- **[Repeats are played in written order]** → Acceptable for practising sections. Repeat expansion is a follow-up.

## Migration Plan

Greenfield, so there is nothing to migrate.

- **Deploy:** as a static site to a free HTTPS static host (e.g. Cloudflare Pages or GitHub Pages), then install from Chrome on the phone.
- **Rollback:** redeploy the previous build. The service worker uses a prompt-to-update flow, so a bad deploy never silently replaces a working offline install.

## Open Questions

- Which compression format and sample density give the best size-vs-quality trade-off for the piano samples. This can be tuned after the sampler works.
- The exact colours for the right and left hands, and for the highlights. Visual polish, decided during implementation.

### D12. Zoom and full screen (added after the first on-device test)
On the phone, the single-line score came out tiny. The one system must be tall enough for the highest and lowest notes of the *whole* piece, and the SVG was scaled to fit that whole height into a short strip.
- **Zoom model:** `zoom` multiplies the fit-everything height. The default (`null`) is "fit staves": the band from just above the top staff to just below the bottom staff fills the area (measured from the first bar's staff lines). The score area scrolls in both directions. Horizontal follow only sets `scrollLeft`, and a scroll that changes only `scrollTop` doesn't disable follow.
- **Re-layout on zoom:** set the SVG's CSS size, recompute bar geometry, and keep the bar under the focus point (view centre or pinch centre) in place. Vertical scroll re-centres on the staves band, except during a pinch, where it stays anchored to the pinch point.
- **Pinch:** a two-finger pinch applies a cheap CSS `transform: scale()` to the content while moving, then commits one real resize on release, so the big SVG isn't re-laid out on every touch move. The score area uses `touch-action: pan-x pan-y`, so the browser never page-zooms there.
- **Full screen:** `document.documentElement.requestFullscreen({ navigationUI: 'hide' })` followed by a best-effort `screen.orientation.lock('landscape')`. The button is hidden when `display-mode: fullscreen` already applies (the installed PWA).

### D13. Playback cursor and page turns
- **Cursor:** the thin playhead line is replaced by a box around the latest onset column at or before the current position, spanning both staves. Onset columns are measured from notehead boxes after each layout.
- **Page turns:** a page turn is one smooth `scrollTo`. While it is in flight, `follow()` judges against its target, not the current `scrollLeft`. The first version re-issued the scroll every frame, which restarted the animation, crawled about 2 px per frame, and overrode user swipes. A real user scroll cancels the page turn in flight.
- **Latency-compensated position (found on the phone).** `Transport.getTicksAtTime(t)` throws for a time before the Transport started. On Android, "now − output latency" falls before the start for the first ~100–300 ms. The player now remembers when and where playback (re)started and returns that position until then. The animation-frame loop also reschedules before doing any work, so one bad frame can never freeze the cursor and keys again. The browser checks emulate a 250 ms output latency and fail on any console error.
