# piano-keyboard Specification

## Purpose
Shows an on-screen piano keyboard under the score that lights up the keys being played. The user sees exactly which keys to press and with which hand.

## Requirements

### Requirement: Keys light while notes sound
The system SHALL light up each key while its note is sounding in playback and unlight it when the note ends. When the same pitch is repeated, the key SHALL visibly re-trigger.

#### Scenario: Single note
- **WHEN** playback sounds middle C
- **THEN** the C4 key is lit for the note's duration and then returns to normal

#### Scenario: Repeated note
- **WHEN** the same pitch is played twice in a row
- **THEN** the key shows two distinct presses rather than one continuous highlight

### Requirement: Hands distinguished by colour
Notes from the upper staff (right hand) and lower staff (left hand) SHALL light keys in two distinct colours. When both hands play the same key at once, the key SHALL show both.

#### Scenario: Two hands
- **WHEN** the treble staff plays E5 and the bass staff plays G2 together
- **THEN** E5 lights in the right-hand colour and G2 in the left-hand colour

### Requirement: Visible range follows the music
The keyboard SHALL show a phone-width range of keys (at least two octaves) sized for readability. During playback the range SHALL shift so the sounding notes are visible, without jumping on every note.

#### Scenario: Notes outside view
- **WHEN** an upcoming note is outside the currently visible keys
- **THEN** the keyboard range shifts smoothly so that note is visible when it sounds

#### Scenario: Wide spread
- **WHEN** the sounding notes span more than the visible range
- **THEN** the keyboard zooms out (narrower keys) enough to show all of them

### Requirement: Key labels
The keyboard SHALL label every C key with its octave (e.g. `C4`). When note names are toggled on, lit keys SHALL also show their letter name, spelled the same way as the score's label.

#### Scenario: Lit key label
- **WHEN** note names are on and B♭3 sounds
- **THEN** the lit key shows `B♭`
