# Tasks

## 1. Project setup

- [x] 1.1 Scaffold Vite + React + TypeScript app in `sheetmusik/` with `git init`, a linter (oxlint, the current Vite template default, in place of ESLint), and Prettier; verify `npm run dev`, `npm run build`, and `npm run lint` succeed
- [x] 1.2 Add Vitest and a trivial passing test; verify `npm test` runs green
- [x] 1.3 Add dependencies (`verovio`, `tone`, `idb`, `vite-plugin-pwa`) and verify the build still succeeds and the Verovio WASM is emitted into `dist/`
- [x] 1.4 Document phone dev workflow in `README.md` (`npm run dev -- --host`, `adb reverse tcp:5173 tcp:5173`, `chrome://inspect`); verify by loading the dev server on the Android phone via `localhost:5173` — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): dev server loaded on the phone at `localhost:5173` via `adb reverse`.*

## 2. Verovio spike and test fixtures

- [x] 2.1 Write MusicXML fixtures in `test/fixtures/`. Cover: B♭-major key signature with a natural, accidental carried within a bar, tied notes, meter changes 4/4 → 7/8 → 12/8, a tempo marking, and a no-tempo file. Verify each loads in MuseScore or Verovio without errors
- [x] 2.2 Hand-transcribe bars 1–4 of *Marriage d'Amour* (both staves) as `test/fixtures/marriage-damour-1-4.musicxml`; verify it renders and visually matches the PDF bars 1–4. Narrowed from bars 1–8: from bar 5 the right hand splits into two voices with high ledger notes that can't be read reliably from the image. Bars 1–4 cover 4/4→3/4→7/8, B♭/E♭, 16th runs, and a tie. Beams are omitted (flags shown); pitches and rhythms match.
- [x] 2.3 Spike: load fixtures with Verovio in Node and record what the timemap and `getElementAttr` expose. Check ties, `accid.ges`, staff membership, measure boundaries, and tempo. Write findings into design.md D3; verify the findings section is committed

## 3. Timeline core

- [x] 3.1 Implement a Verovio worker wrapper (load xml/mxl, render SVG with `breaks: none` and `mnumInterval: 1`, return timemap and note attributes); verify by a test that loads a fixture and returns non-empty SVG and timemap
- [x] 3.2 Implement the `Timeline` builder (NoteEvents with midi, staff, onQ, offQ, and Bars with startQ/endQ, plus TempoMap with the 100 qpm default); verify unit tests for bar lengths across meter changes and the default tempo
- [x] 3.3 Implement tie merging in the timeline; verify the tie fixture yields one event with the combined duration
- [x] 3.4 Implement note-label spelling (pname + accid/accid.ges, ♭/♯, natural cancels key); verify unit tests for key-signature flat, natural, and carried-accidental scenarios
- [x] 3.5 Implement pure time helpers (bar → ticks, Q ↔ seconds with tempo map and factor, active-events lookup at Q); verify unit tests including loop-boundary and tempo-change cases

## 4. Score library

- [x] 4.1 Implement IndexedDB score store (add, list by lastOpenedAt, get, delete, and debounced settings update); verify unit tests with `fake-indexeddb`
- [x] 4.2 Build import flow (file picker accepting .musicxml/.xml/.mxl, title from file or filename fallback, validation via Verovio load, error message naming the file); verify tests for valid xml, valid mxl, missing title, and invalid file
- [x] 4.3 Build library screen (list, empty state with import action, tap to open, delete with confirm); verify manually on phone: import, reopen after closing app, delete — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): imported a file, closed and reopened the tab (score still listed), deleted it with the confirm dialog; other scores untouched.*

## 5. Score view

- [x] 5.1 Render the single-line score in a horizontal scroll container, with bar numbers and staves shown together; verify the reference fixture shows bars 1–4 on one line with time-signature changes visible
- [x] 5.2 Cache measure x-ranges after layout and implement tap-to-select-bar; verify tapping bar 4 marks it as the start position — *Verified with bar 3 in `scripts/smoke.mjs` (marker + return-to-start).*
- [x] 5.3 Implement the note-name overlay (labels placed from notehead bboxes, chord collision nudge, `.show-names` toggle); verify in the reference fixture that B-line notes read `B♭` and the toggle hides/shows labels without re-render — *Labels are placed from the notehead glyph position; chords share one column with ≥150-unit vertical spacing (`test/scoreDisplay.test.ts`).*
- [x] 5.4 Implement the note-highlight class toggling API (`setActive(ids)`); verify a component test that the given ids gain and lose the class

## 6. Playback

- [x] 6.1 Set up Tone Sampler with bundled Salamander samples and AudioContext resume on first gesture, plus a loading state; verify on phone that a test note plays after first tap — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): piano loaded after the first tap and Android reported an active Chrome audio stream while playing (not listened to by the agent).*
- [ ] 6.2 Schedule timeline events on the Transport (ticks from onQ, scoreQpm × factor bpm, score tempo changes); verify the reference fixture plays both staves in time by ear and that the no-tempo fixture runs at 100 qpm (Transport bpm check in test) — *Implemented; passes in headless Chromium (Pixel 7 landscape emulation, `npm run e2e`); listening check by ear pending; the 100 qpm default is covered in `test/timeline.test.ts`. On-device: notes and highlights stay in step with playback.*
- [x] 6.3 Implement transport controls (play, pause/resume, return-to-start precedence, start from selected bar, releaseAll on pause/seek); verify a manual checklist against the playback spec scenarios — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): pause/resume continues in place, return-to-start goes to the loop start when looping and to the tapped bar otherwise, tapping a bar while playing jumps there.*
- [ ] 6.4 Implement tempo control (25–200% in 5% steps, live change, BPM display); verify by test that the bounds clamp, and on phone that a mid-playback change keeps position and pitch — *Implemented; passes in headless Chromium (Pixel 7 landscape emulation, `npm run e2e`); bounds are in `test/playbackLogic.test.ts`; on the phone a mid-playback change (60%→65%) kept the position; pitch check by ear pending.*
- [x] 6.5 Implement loop mode (tap start/end bars, Transport loop on bar ticks, tempo re-applied at wrap, visible range marker, toggle off keeps range, clear); verify a single-bar loop and a 7/8→6/8 loop wrap with no gap on phone — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): loop 3–4 (3/4→7/8; the fixture has no 6/8) and a single-bar 7/8 loop wrap seamlessly by position, and Chrome's AudioFlinger track reported 0 underruns across the wraps.*

## 7. Visual sync and keyboard

- [x] 7.1 Implement the rAF sync loop (Transport position → Q with latency offset → active events → diff → score highlights); verify highlights track audio on phone and remain correct after seek, pause, and loop wrap — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): keys and notes lit in every sample while playing, correct after seek, pause (cleared) and loop wrap.*
- [x] 7.2 Implement auto-follow scrolling with a manual-scroll override and a "follow" button; verify on phone that swiping during playback stops follow and the button resumes it — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): finger swipe during playback stops follow and shows Follow; tapping it brings the cursor back. Found on the phone: at 774 px wide the Follow button was off-screen, so it now floats over the score (see 10.6).*
- [x] 7.3 Build the 88-key SVG keyboard with RH/LH colours, both-hands split fill, re-trigger on repeated notes, C-octave labels, and lit-key name labels when names are on; verify a component test for lit state per hand and the repeated-note re-trigger
- [x] 7.4 Implement the keyboard viewport (2-octave minimum, look-ahead of ~2 bars, eased shift, zoom-out for wide spans); verify on the reference fixture that all sounding keys stay visible and the view doesn't jitter on every note — *Verified in `scripts/follow-check.mjs` with the 24-bar `long-scales` fixture, because the 4-bar reference fits on one keyboard view.*

## 8. App shell and PWA

- [x] 8.1 Build the landscape practice layout (top control bar with ≥44px targets, score middle, keyboard bottom, portrait rotate hint); verify on phone that all three are visible without page scroll — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): controls, score and keyboard all visible without page scroll, controls ≥44 px; portrait shows the rotate hint and stays usable. Control bar width fixed for 774 px (see 10.6).*
- [x] 8.2 Persist and restore per-score settings (tempo %, loop range, names toggle); verify by setting 70% + loop 4–7, closing the app, and reopening — *Verified in `scripts/smoke.mjs` with 90% + loop 2–3 + names across a page reload, because the reference fixture has 4 bars.*
- [x] 8.3 Add Screen Wake Lock on practice view with re-acquire on visibilitychange; verify the screen stays on past the phone's timeout — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): with the practice view open and no touches, the screen stayed on for 80 s past the 60 s timeout; Android listed a screen wake lock for Chrome.*
- [x] 8.4 Configure vite-plugin-pwa (manifest fullscreen/landscape, icons, precache app + WASM + samples, prompt-to-update); verify Lighthouse PWA installability and that after install, airplane mode still renders and plays a library score — *Lighthouse no longer audits PWAs; verified with Chrome's `Page.getInstallabilityErrors` (none) plus offline reload and playback in `scripts/offline-check.mjs`. Install on the phone is covered by 8.5/9.1.*
- [ ] 8.5 Deploy to a static HTTPS host and document the deploy steps in `README.md`; verify install from Chrome on the phone using the deployed URL — *Needs a hosting choice and account (see summary).*

## 9. End-to-end acceptance

- [ ] 9.1 Run the full practice flow on the Android phone with the *Marriage d'Amour* fixture. Steps: import → names on → loop bars 4–7 at 60% → keys light by hand → close/reopen restores settings. Verify every scenario in the five spec files is observed, and note any deviations as follow-ups

## 10. Zoom and full screen (from the first on-device test)

- [x] 10.1 Score zoom: fit-staves default, −/+/reset buttons, persisted per score, vertical panning that keeps horizontal follow; verify in `scripts/smoke.mjs` that zoom in grows the SVG, the staves stay in view, and the zoom survives a reload, plus unit tests for the zoom maths — *Default "fit staves" makes the staves fill 86% of the score height on the reference piece. Verified by `test/zoom.test.ts` and `scripts/smoke.mjs`.*
- [x] 10.2 Pinch to zoom on the score (CSS scale while pinching, commit on release, no page zoom); verify on phone — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): two-finger pinch scales live and commits on release (score 165 → 414 → 207 px tall); page zoom stays 1.*
- [x] 10.3 Full-screen toggle with landscape lock, hidden in the installed app; verify in `scripts/smoke.mjs` that it enters and leaves full screen, and on phone that the browser and status bars disappear — *On-device (2026-11-28, Android 16, Chrome 158, driven over USB debugging): status and address bars hidden in full screen, exit restores. Found on the phone: the staves were not re-centred after the resize (see 10.5).*
- [x] 10.4 Playback cursor: a box around the current onset column spanning both staves, stepping note to note, resting on the start point when stopped; replaces the thin playhead line. Verify in `scripts/smoke.mjs` that during playback the sounding noteheads sit inside the cursor box, and that it moves to the tapped bar — *Checked against the newest sounding notes; earlier, longer notes in another voice can still sound to its left, which is expected.*
- [x] 10.5 Re-fit the score when the score area changes size (full screen, rotation, window resize): keep the zoom and horizontal position, re-centre the staves; verify `scripts/smoke.mjs` grows and shrinks the viewport and both staves stay inside the score area (fails with the old behaviour), and on the phone in full screen
- [x] 10.6 Fit the control bar on the phone's 774 px landscape browser width with a loop set (tighter spacing) and move the Follow button to float over the score; verify `scripts/smoke.mjs` checks no control-bar overflow at 774×253, and on the phone the Follow button is reachable
