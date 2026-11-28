# hand-practice Specification

## Purpose
Lets the user practise one hand of a two-staff piano score while the app plays the other hand, and shows on the keyboard which notes are the user's to play.

## Requirements

### Requirement: Choose the hand to practise
The practice view SHALL offer a hand choice with three modes: Both, Right and Left. In Right mode the user plays the upper staff and in Left mode the lower staff. In Both mode the app plays everything, as without this feature. The control SHALL show the current mode at a glance, and its accessible name SHALL state the mode.

#### Scenario: Cycle the modes
- **WHEN** the user taps the hand control repeatedly, starting in Both
- **THEN** the mode changes to Right, then Left, then back to Both

#### Scenario: Mode visible at a glance
- **WHEN** the mode is Right
- **THEN** the control shows the left-hand letter filled in the left-hand colour and the right-hand letter as an outline in the right-hand colour

### Requirement: The practised hand is silent
In Right or Left mode, the app SHALL NOT sound any note of the practised hand's staff, and SHALL play the other staff's notes as it does in Both mode. Changing the mode during playback SHALL take effect from the next note without stopping playback.

#### Scenario: Right hand practice
- **WHEN** the mode is Right and the score plays
- **THEN** only lower-staff notes sound, at their usual time and length

#### Scenario: Switch while playing
- **WHEN** the user switches from Both to Left during playback
- **THEN** playback continues, and from then on only upper-staff notes sound

### Requirement: The user's notes are shown as outlines
While the score plays in Right or Left mode, keys of the practised hand's current notes SHALL be marked as outlines in that hand's colour, distinct from the filled keys of notes the app is sounding. A key that is both sounding and the user's SHALL show as sounding. Score highlighting, the cursor and the keyboard's visible range SHALL behave as in Both mode.

#### Scenario: Guide keys
- **WHEN** the mode is Right and the right hand holds E5 while the left hand plays G2
- **THEN** G2 is filled in the left-hand colour and E5 is outlined in the right-hand colour

#### Scenario: Nothing outlined in Both
- **WHEN** the mode is Both
- **THEN** no key is outlined, and every current note lights filled, as without this feature

### Requirement: Only for two-staff scores
The hand choice SHALL be available only for scores with exactly two staves. For other scores the control SHALL be shown disabled with an explanation, and the score SHALL play in Both mode whatever mode was saved.

#### Scenario: Single-staff melody
- **WHEN** a score with one staff is open
- **THEN** the hand control is disabled, explains that it needs a two-staff piano score, and every note sounds

### Requirement: Hand choice saved per score
The hand mode SHALL be saved per score with the other practice settings and restored when the score is reopened. Scores saved before this feature SHALL open in Both mode.

#### Scenario: Restored after reopening
- **WHEN** the user picks Left for a score, leaves, and reopens it
- **THEN** the mode is Left

#### Scenario: Older score
- **WHEN** a score imported before this feature is opened
- **THEN** the mode is Both

### Requirement: Works with the other practice tools
The hand mode SHALL NOT change looping, tempo, the metronome, the count-in or note-name labels.

#### Scenario: Count-in then one hand
- **WHEN** the mode is Right, the count-in is on, and the user presses play
- **THEN** the count-in clicks sound, then only lower-staff notes sound, while the right-hand keys show as outlines
