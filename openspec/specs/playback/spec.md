# playback Specification

## Purpose
Plays the score with a piano sound so the user can hear the piece and practise along. It provides tempo control and looping of bar ranges.

## Requirements

### Requirement: Piano playback of the score
The system SHALL play every note of the score with a sampled acoustic piano sound, at the pitch and duration written in the score, including ties (tied notes sound once for their combined duration).

#### Scenario: Play from start
- **WHEN** the user presses play with no start bar selected
- **THEN** playback begins at bar 1 and all staves sound together

#### Scenario: Tied notes
- **WHEN** a note is tied to the next note of the same pitch
- **THEN** it sounds as one note lasting both durations, without re-attacking

### Requirement: Transport controls
The system SHALL provide play, pause, and return-to-start controls. Pause SHALL keep the current position, so play resumes from it.

#### Scenario: Pause and resume
- **WHEN** the user pauses mid-bar 5 and then presses play
- **THEN** playback resumes from the paused position

#### Scenario: Return to start
- **WHEN** the user presses return-to-start
- **THEN** the position moves to the loop's start bar if looping is on, otherwise to the selected start bar, otherwise to bar 1

### Requirement: Start from a selected bar
The system SHALL start playback at the beginning of the bar the user selected.

#### Scenario: Start at bar 12
- **WHEN** the user taps bar 12 and presses play
- **THEN** playback begins at the first beat of bar 12

### Requirement: Score tempo honoured
Playback SHALL follow the tempo markings in the score, including tempo changes. If the score has no tempo marking, playback SHALL use 100 quarter notes per minute.

#### Scenario: No tempo in file
- **WHEN** a score without tempo markings is played at 100%
- **THEN** it plays at 100 quarter notes per minute

### Requirement: Tempo scaling
The system SHALL let the user scale the tempo from 25% to 200% of the score's tempo in steps of 5%, and show the resulting beats per minute. Changes SHALL take effect during playback without restarting or changing pitch.

#### Scenario: Slow down while playing
- **WHEN** the user changes tempo from 100% to 60% during playback
- **THEN** playback continues from the same position at 60% speed and pitch is unchanged

#### Scenario: Tempo bounds
- **WHEN** the user tries to go below 25% or above 200%
- **THEN** the tempo stays at the bound

### Requirement: Loop a range of bars
The system SHALL let the user set a loop from a start bar to an end bar (inclusive, the same bar allowed). While looping is on, playback SHALL jump from the end of the end bar to the start of the start bar with no audible gap or extra delay.

#### Scenario: Loop bars 4–7
- **WHEN** the user sets a loop over bars 4–7 and presses play
- **THEN** playback starts at bar 4, plays through bar 7, and repeats from bar 4 until stopped

#### Scenario: Loop across time-signature changes
- **WHEN** a loop spans bars in 7/8 and 6/8
- **THEN** each bar plays its full written length and the loop timing is correct

#### Scenario: Single-bar loop
- **WHEN** the start and end bar are the same
- **THEN** that one bar repeats

### Requirement: Loop visible and clearable
The loop range SHALL be visibly marked on the score. The user SHALL be able to turn the loop off without losing the range, and clear the range entirely.

#### Scenario: Toggle loop off
- **WHEN** the user turns looping off during playback
- **THEN** playback continues past the end bar, and the range is kept for turning back on

### Requirement: Notes released at stop and jumps
The system SHALL stop all sounding notes when playback pauses or stops. It SHALL do the same when playback jumps to a new position, except at the loop wrap, where notes end at their written duration.

#### Scenario: Pause silences
- **WHEN** the user pauses during a long chord
- **THEN** the chord stops sounding promptly
