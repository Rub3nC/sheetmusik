# Tasks

## 1. Model and rules

- [x] 1.1 Add `staffCount` to the timeline from the MEI `staffDef` `n` values (design H1). Verify timeline tests: `marriage-damour-1-4` and `meter-changes` give 2; `untitled`, `pickup` and `no-meter` give 1
- [x] 1.2 Add `silentStaff(hand, staffCount)` to `playbackLogic.ts`. Verify unit tests: right → 1, left → 2, both → null, and null for any hand when `staffCount` is not 2
- [x] 1.3 Add `hand: 'both' | 'right' | 'left'` to `PracticeSettings` with default `'both'`. Verify a `db` test that a record saved without it opens as `'both'` and a saved `'left'` round-trips

## 2. Sound

- [x] 2.1 Add `Player.setSilentStaff()`, read in the note callback, and the `__sheetmusikNotes` test hook (design H2). Verify by a smoke step on `marriage-damour-1-4`: in Right mode the note log has staff-2 notes and no staff-1 notes, and in Both mode it has both
- [x] 2.2 Release the silenced staff's sounding notes when the mode changes during playback. Verify by a smoke step that switching Both → Left mid-play keeps playing (the cursor advances) and that later log entries are staff 1 only

## 3. Keyboard guide

- [x] 3.1 Add guide notes to `KeyboardView.setSounding(notes, guide)` with the `guide` + `rh`/`lh` classes and CSS outlines; sounding wins on a shared key, and guide keys get no press animation (design H3). Verify `test/keyboard.test.ts` cases: a guide-only key has `guide rh` and no `lit`; a key in both sets is `lit` without `guide`; an empty guide clears outlines
- [x] 3.2 Split the active notes in `PracticeScreen`'s frame loop by `silentStaff`. Verify by a smoke step that in Right mode while playing there are outlined `rect.key.guide.rh` keys and no filled `rect.key.lit.rh` keys, and in Both mode there are no guide keys

## 4. Control

- [x] 4.1 Add the hand toggle to the control bar's `practice` group: L/R letters drawn filled or outlined by mode, an accessible name with the mode, tap to cycle, saved setting (design H4). Verify a smoke step that three taps cycle the names "Hands: you play right" → "Hands: you play left" → "Hands: both", and that the mode survives a reload
- [x] 4.2 Disable the toggle with an explanation when `staffCount !== 2`, and force Both. Verify a smoke step that imports `untitled.musicxml`: the button is disabled with the explanation, and all notes are logged as sounding
- [x] 4.3 Add the hand radio group to the More menu. Verify the portrait smoke step: the menu has "Both hands", "Right hand — you play" and "Left hand — you play" as radio items, and choosing one updates the bar's state after rotating back
- [x] 4.4 Update the 774 × 253 smoke check for the new layout: no overflow, zoom in the More menu, and every other control in the bar, hand toggle included. Verify it passes, and that the width sweep from 900 to 360 px still finds no overflow

## 5. Docs and integration

- [x] 5.1 Update `README.md`'s feature list with hand practice (how to use the L R toggle and what outlines mean). Verify the README describes the three modes
- [x] 5.2 Run `npm run lint`, `npm run format:check`, `npm test`, `npm run e2e` and `openspec validate add-hand-practice --strict`. Verify all pass
- [x] 5.3 On the phone through the running dev server: the toggle cycles, Right/Left silence the right staff, outlined keys are visible on white and black keys at 774 × 253, a mid-play switch sounds clean, and zoom sits in ⋯ with a loop set. Verify with screenshots, and confirm the sound with the user — *On-device (2026-11-28, 774 × 253 with a loop): the hand button is in the bar and zoom is in ⋯ with no overflow; in Right mode only lower-staff notes sounded and right-hand keys were outlined in every sample, never filled; switching to Left mid-play kept playing with only upper-staff notes after. The user confirmed by ear that it works as intended.*
