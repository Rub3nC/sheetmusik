# Design

## Context

The motivation is in `proposal.md`; the requirements are in `specs/hand-practice/spec.md` and `specs/app-shell/spec.md`. What exists today:

- **Notes and staves.** Every `NoteEvent` in the timeline has `staff` (1 = upper, 2 = lower), read from the MEI nesting (`staffByNoteId`). The MEI's `staffDef` elements give the number of staves. The two-staff fixtures (`marriage-damour-1-4`, `meter-changes`) have `n="1"` and `n="2"`, and `untitled`, `pickup` and `no-meter` have one staff.
- **Player.** `Player` schedules every note once on the Transport at construction. The callback calls `piano.triggerAttackRelease(...)`. The metronome added a pattern for live settings: flags (`metronomeOn`, `accentOn`) read when each event fires, so a change applies from the next event without rescheduling.
- **Keyboard.** `KeyboardView.setSounding(notes)` lights keys `lit` with an `rh`/`lh`/`both` colour class per staff. `PracticeScreen`'s animation-frame loop passes `noteIndex.at(q)`, the notes active at the heard position, while playing and not counting in.
- **Control bar.** It's planned by `planToolbar` with groups `title → zoom → fullscreen → practice → edit → compact`. At 774 px with a loop set, measured 2026-11-28, there are 10 px spare.
- **Settings.** `PracticeSettings` is merged with `DEFAULT_SETTINGS` on load (`withDefaults`), so a new field with a default needs no migration.

## Goals / Non-Goals

**Goals:**
- One-tap switching between Both, Right and Left, effective immediately, even during playback.
- A single visual rule shared by the toggle and the keyboard: filled = the app is sounding it, outline = you play it.
- No change in behaviour or timing in Both mode.

**Non-Goals:**
- A quiet guide volume, "wait for me" mode, staff dimming in the score, and per-voice hand assignment (see the proposal).
- Scores with more than two staves, for example voice plus piano. The toggle is disabled for them rather than guessing which staff is which hand.

## Decisions

### H1. Hand = staff; available only with exactly two staves

`buildTimeline` adds `staffCount`: the number of distinct `n` values among the MEI `staffDef`s. Counting staffs among notes would miss a staff that only has rests in the loaded bars.

The hand choice applies only when `staffCount === 2`:
- `right` silences staff 1.
- `left` silences staff 2.

A helper `silentStaff(hand, staffCount): 1 | 2 | null` in `playbackLogic.ts` holds this rule and is unit tested. It returns `null` for Both and for unsupported scores, so a saved "left" on a one-staff score has no effect, as the spec requires.

Alternative: assign hands by MusicXML part. Piano music is one part with two staves, so the staff is the right unit.

### H2. Silencing in the Player: a flag read when each note fires

`Player.setSilentStaff(staff: 1 | 2 | null)` stores the flag. The note callback returns early when `n.staff === this.silentStaff`. This is the same pattern as the metronome flags: there's no rescheduling, loops and seeks keep working, and a change takes effect from the next note.

When the mode changes during playback, notes of the newly silenced hand that are already sounding are released, using `piano.triggerRelease(freq, now)` for the silenced staff's notes active at the current position. That way the hand stops at once instead of ringing out. Notes of the hand that becomes audible start with its next note; held notes are not re-attacked mid-way.

A test hook, `globalThis.__sheetmusikNotes`, gets `{ midi, staff, time }` per triggered note, in the same way as the metronome's click log. It's a no-op unless the page defines it.

Alternative: separate Transport parts per staff, muted with `Part.mute`. That's cleaner in theory, but it means restructuring the scheduling that already works on the device, for the same result.

### H3. Keyboard: a second, outlined set

`KeyboardView.setSounding(notes, guide = [])`:
- `guide` notes mark their keys with a `guide` class plus `rh`/`lh`.
- CSS draws a guide key with an inset ring and a faint tint of the hand colour. White and black keys both get a 3 px ring, so it reads at 80 px key height.
- A key that's in both sets shows as sounding (filled), and the guide marks are cleared.
- Guide keys don't get the press animation. That stays for sounding notes, so a new press is only ever animated for real sound.

`PracticeScreen`'s frame loop splits `noteIndex.at(q)` by `silentStaff`. The silenced staff's notes go to `guide`, the rest to `sounding`.
- Score highlights (`display.setActive`) keep using every active note, which is spec: "as in Both mode".
- The keyboard's visible-range planning already uses every note per bar, so it's unchanged.

### H4. The toggle: one button that cycles, letters drawn by mode

There's one `Button` (`size="icon-touch"`, about 52 px wide to fit "L R") in the control bar's `practice` group, between note names and the metronome.
- **Content:** two letters, L and R.
- **Style:** a letter the app plays is filled in its hand colour. A letter you play gets a 1.5 px ring of the hand colour around a transparent background.
- **States:** Both draws both filled. Right draws L filled and R outlined. Left is the mirror.
- **Accessible name:** "Hands: both", "Hands: you play right" or "Hands: you play left".
- **Tap:** cycles `both → right → left → both` and saves the setting.

When `staffCount !== 2` the button is `disabled`, with `title`, `aria-label` and the tooltip text "Hands: needs a two-staff piano score". Both letters are dimmed.

**More menu:** when the `practice` group has overflowed, it gains a `DropdownMenuRadioGroup` with "Both hands", "Right hand — you play" and "Left hand — you play". The group is disabled for unsupported scores.

**Width:** the new item adds about 56 px. At 774 px with a loop set, `planToolbar` then moves `zoom` into the menu, as the modified app-shell scenario says. No planner change is needed: the item simply belongs to the existing `practice` group.

### H5. Setting

`PracticeSettings.hand: 'both' | 'right' | 'left'`, with `DEFAULT_SETTINGS.hand = 'both'`. Older records get Both through `withDefaults`, the same path the metronome settings use. A `db` test locks that in.

## Risks / Trade-offs

- **Releasing notes on a mid-play switch could click.** Tone's sampler release uses its normal release envelope (1 s release set at load), so it fades rather than cuts. → Check by ear on the phone during the device pass.
- **Outlined black keys at small sizes.** A ring on a 0.6-width black key can be hard to see. → Use the same ring width as white keys and a light tint fill. Check in the 774 × 253 phone screenshot, and thicken the ring if needed.
- **Mixed hands on one staff.** Composers sometimes write a few left-hand notes on the upper staff. They'd be silenced in Right mode. → This is accepted (staff = hand is the convention) and listed as out of scope.
- **Zoom moves into ⋯ at 774 px whenever a loop is set.** This is a deliberate trade the user accepted. Zoom is set once per score and pinch still works.

## Migration Plan

No data migration: the new setting defaults through `withDefaults`. It ships through the existing Pages workflow, and installed apps get it with the update toast. To roll back, revert the commit. A saved `hand` field is ignored by older code.
