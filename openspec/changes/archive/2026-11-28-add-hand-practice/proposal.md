# Proposal

## Why

Practising one hand at a time is the most common way to learn a piano piece. You learn the right hand while the left hand keeps the harmony and the beat, then swap. Today the app always plays both hands, so the only way to practise one hand is to play over the app's own copy of it, which hides your mistakes and your timing.

## What Changes

- **Hand toggle.** A one-tap "L R" toggle in the practice control bar cycles Both → Right → Left → Both. Each letter shows its hand's colour (L orange, R blue). The hand the app plays is drawn filled and the hand you play is drawn as an outline, so the mode is visible at a glance. The control's accessible name states the mode.
- **Right mode:** you play the right hand (the upper staff). The app plays only the left hand and makes no sound for right-hand notes. **Left mode** is the mirror. **Both** is today's behaviour.
- **Keyboard.** Keys of notes the app plays light filled, as now. Keys of notes in the hand you practise light as outlines in that hand's colour, to show what to play. The rule throughout is **filled = sounding, outline = you play**.
- **Score.** Score highlighting, the cursor, loops, the metronome and the count-in work as before in every mode.
- **Unsupported scores.** The toggle is disabled for scores that don't have exactly two staves (for example a melody on one staff), with a short explanation.
- **Saved setting.** The choice is saved per score with the other practice settings. Scores saved before this change open in Both.
- **Narrow screens.** When the control bar runs out of room, the toggle leaves together with note names and the metronome, and is offered in the More menu as a three-way choice. At the phone's 774 px with a loop set, the zoom controls move into ⋯ first. They're the lowest priority, and pinch zoom still works.

Out of scope:
- A quiet "guide" volume for the hand you play.
- "Wait for me" mode, which needs MIDI input.
- Dimming the other staff in the score.
- Choosing hands per voice instead of per staff.

## Capabilities

### New Capabilities
- `hand-practice`: choosing which hand the user plays, which notes the app sounds and which it leaves to the user, how the user's notes are shown on the keyboard, when the choice is available, and how it is saved.

### Modified Capabilities
- `app-shell`: the "Overflow order" requirement gains the hand toggle in the group that leaves with note names and the metronome, and its More-menu scenario includes the hand choice.

## Impact

- **`src/score/timeline.ts`:** a staff count read from the MEI `staffDef`s, so the app knows whether the hand choice applies.
- **`src/audio/player.ts`:** a "silent staff" setting checked when each note fires, plus a test hook that records triggered notes, like the metronome's click log.
- **`src/keyboard/keyboardView.ts`:** a second set of "guide" notes drawn as outlined keys.
- **`src/library/db.ts`:** a `hand` setting, `'both' | 'right' | 'left'`, defaulting to `'both'`.
- **`src/ui/`:**
  - the toggle in `ControlBar.tsx`, in the overflow group `practice`;
  - a radio group in the More menu;
  - `PracticeScreen.tsx` splitting the active notes into sounding and guide.
- **Tests:** unit tests for the staff count and settings defaults; smoke checks for the note log (no right-hand notes sound in Right mode), outlined guide keys, the disabled toggle on a one-staff score, and the More-menu radio group.
- No new dependencies.
