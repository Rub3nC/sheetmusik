# metronome Specification

## Purpose
Gives the user a steady beat to practise against: clicks on every beat while the score plays, an optional one-bar count-in before the music starts, and an optional accent on the first beat of each bar.

## Requirements

### Requirement: Beats follow the time signature
The system SHALL derive the beats of every bar from the time signature in force for that bar: the upper number gives the beats per bar, and the lower number gives the note value of one beat. Time-signature changes SHALL take effect from the bar where they appear.

#### Scenario: Common meters
- **WHEN** bars are in 4/4, 3/4, 2/2, 6/8 and 7/8
- **THEN** they have 4 quarter-note beats, 3 quarter-note beats, 2 half-note beats, 6 eighth-note beats and 7 eighth-note beats respectively

#### Scenario: Meter change mid-piece
- **WHEN** a piece in 4/4 changes to 3/4 at bar 3 and to 7/8 at bar 4
- **THEN** bars 1–2 have 4 beats, bar 3 has 3 beats, and bar 4 has 7 beats

#### Scenario: Pickup bar
- **WHEN** the first bar of a 4/4 piece is a one-beat pickup
- **THEN** that bar has a single beat, falling on the bar's beat 4, and bar 2 starts on beat 1

#### Scenario: No time signature
- **WHEN** the score has no time signature
- **THEN** bars are treated as 4/4

### Requirement: Metronome during playback
While the metronome is switched on and the score is playing, the system SHALL sound a click on every beat. The clicks SHALL follow the current tempo percentage, tempo changes in the score, and loop wraps, and stop when playback pauses or stops. Switching the metronome on or off during playback SHALL take effect from the next beat.

#### Scenario: Clicks in time with the music
- **WHEN** the metronome is on and a 3/4 bar plays at 50% tempo
- **THEN** three clicks sound in the bar, one on each beat, at half the score's speed, in time with the notes

#### Scenario: Looping with metronome
- **WHEN** the metronome is on and a loop of bars 2–3 wraps
- **THEN** the clicks continue without a gap or a doubled click at the wrap

#### Scenario: Toggle while playing
- **WHEN** the user switches the metronome off during playback
- **THEN** no further clicks sound and the music continues uninterrupted

### Requirement: Count-in before playback
While the count-in is switched on, pressing play SHALL first sound one bar of clicks, one per beat, using the beats per bar and beat value of the bar containing the start position. The tempo SHALL be the one in force there, at the current tempo percentage. The music SHALL begin exactly one beat after the last click. While the count-in is off, play SHALL start immediately.

#### Scenario: Count-in in 4/4
- **WHEN** the count-in is on and the user presses play at the start of a 4/4 bar at 100 quarter notes per minute
- **THEN** four clicks sound 0.6 s apart and the bar's first notes sound 0.6 s after the fourth click

#### Scenario: Count-in follows the start bar's meter
- **WHEN** the count-in is on and playback starts in a 7/8 bar
- **THEN** seven clicks, one per eighth note, sound before the music starts

#### Scenario: Pickup bar gets a full count-in
- **WHEN** the count-in is on and playback starts at a one-beat pickup in a 4/4 piece
- **THEN** four clicks sound before the pickup note

#### Scenario: Resume after pause
- **WHEN** the count-in is on and the user resumes from a pause
- **THEN** the count-in plays again, and the music resumes from the paused position one beat after the last click

#### Scenario: Count-in off
- **WHEN** the count-in is off and the user presses play
- **THEN** the music starts immediately, as without this feature

### Requirement: Count-in only before the first loop pass
While looping, the count-in SHALL play only when playback starts, not when the loop wraps back to its first bar.

#### Scenario: Loop wraps without a count-in
- **WHEN** the count-in is on and a loop of bars 2–3 is played
- **THEN** one count-in sounds before the first pass of bar 2, and later passes follow bar 3 without a pause

### Requirement: Count-in display
During the count-in, the system SHALL show the number of the current beat (1, 2, 3…) large over the score, in time with the clicks as heard. The playback cursor SHALL stay at the start position and no keys SHALL light until the music begins. The play control SHALL show as pause.

#### Scenario: Counting shown on screen
- **WHEN** a 4/4 count-in is sounding
- **THEN** the numbers 1, 2, 3, 4 appear in turn as each click is heard, and disappear when the music starts

### Requirement: Cancelling the count-in
Pausing during the count-in SHALL cancel it: no further clicks sound and the music does not start. The position SHALL stay at the start position. Tapping a bar during the count-in SHALL restart the count-in from that bar.

#### Scenario: Pause during count-in
- **WHEN** the user presses pause on click 2 of a count-in from bar 5
- **THEN** the clicks stop, no notes play, and the position is still the start of bar 5

#### Scenario: Tap a bar during count-in
- **WHEN** the user taps bar 8 during a count-in from bar 5
- **THEN** a new count-in starts in bar 8's meter and playback then begins at bar 8

### Requirement: Downbeat accent
While the accent is switched on, the click on beat 1 of every bar SHALL be clearly higher and louder than the other clicks. This applies to both the count-in, whose first click is beat 1, and the metronome. While the accent is off, all clicks SHALL sound the same.

#### Scenario: Accented 3/4
- **WHEN** the accent and metronome are on and 3/4 bars play
- **THEN** every third click, on each bar's first beat, is accented

#### Scenario: Pickup bar has no accent
- **WHEN** the accent and metronome are on and a one-beat pickup bar plays
- **THEN** the pickup's click is unaccented and the next click, on bar 2's beat 1, is accented

### Requirement: Metronome settings
The practice view SHALL offer separate on/off controls for the metronome, the count-in and the accent. Each SHALL show whether it is on. They SHALL be saved per score with the other practice settings, and SHALL be off for new scores and for scores saved before this feature.

#### Scenario: Settings restored
- **WHEN** the user turns on the count-in and accent for a score, leaves, and reopens it later
- **THEN** the count-in and accent are on and the metronome is off

#### Scenario: Existing score
- **WHEN** a score imported before this feature is opened
- **THEN** the metronome, count-in and accent are all off

### Requirement: Click sound available offline
The click sound SHALL be available without a network connection and without extra downloads. It SHALL be clearly audible over the piano at a fixed level.

#### Scenario: Offline clicks
- **WHEN** the phone is offline and the user plays a score with the count-in on
- **THEN** the count-in clicks sound
