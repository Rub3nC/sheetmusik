# score-view Specification

## Purpose
Shows the score readably on a phone in landscape. It can label notes with their letter names and visibly tracks what is playing.

## Requirements

### Requirement: Single-line scrolling layout
The system SHALL render the score as one continuous horizontal line of bars (no page or line breaks). The line SHALL be scrollable by swiping, and all staves of the system (e.g. treble and bass) SHALL be shown together.

#### Scenario: Multi-page piece shown as one line
- **WHEN** a piece with 40 bars is opened
- **THEN** all 40 bars are laid out left to right on a single grand-staff line that the user can swipe through

#### Scenario: Time and key changes rendered
- **WHEN** the score changes time signature (e.g. 4/4 to 7/8)
- **THEN** the new time signature is shown at the bar where it changes

### Requirement: Note-name labels toggle
The system SHALL provide a toggle that shows or hides a letter-name label beside every notehead. The label SHALL be the sounding pitch's letter with any accidental and no octave number.

#### Scenario: Labels on
- **WHEN** the user turns note names on
- **THEN** every notehead shows its letter name, e.g. a G shows `G`

#### Scenario: Labels off
- **WHEN** the user turns note names off
- **THEN** no labels are shown and the score looks like standard notation

### Requirement: Labels respect key signature and accidentals
Note-name labels SHALL reflect the effective pitch, including key signature, explicit accidentals, and accidentals carried through the bar. Flats SHALL show `♭` and sharps `♯`.

#### Scenario: Key signature flat
- **WHEN** the key signature has B♭ and E♭ and a note sits on the B line without an accidental
- **THEN** its label is `B♭`

#### Scenario: Natural sign
- **WHEN** a note in that key has an explicit natural sign on B
- **THEN** its label is `B`

#### Scenario: Accidental carries through the bar
- **WHEN** an F♯ appears and a later F in the same bar on the same line has no accidental
- **THEN** the later note's label is `F♯`

### Requirement: Highlight sounding notes
During playback the system SHALL highlight the noteheads currently sounding and remove the highlight when they end.

#### Scenario: Notes highlight in time
- **WHEN** playback reaches a chord
- **THEN** all of the chord's noteheads are highlighted while it sounds, and unhighlighted after

### Requirement: Follow the playhead
During playback the system SHALL scroll the score automatically to keep the current position visible. If the user scrolls manually during playback, auto-follow SHALL pause until the user taps a "follow" control or playback restarts.

#### Scenario: Auto-scroll
- **WHEN** playback moves past the right edge of the visible area
- **THEN** the score scrolls so the current bar is visible

#### Scenario: Manual scroll pauses follow
- **WHEN** the user swipes the score during playback
- **THEN** auto-scroll stops and a "follow" control appears that resumes it

### Requirement: Bar selection by tapping
The system SHALL let the user tap a bar to select it as a playback start point. Bar numbers SHALL be visible so the user can identify bars.

#### Scenario: Tap a bar
- **WHEN** the user taps bar 12 while stopped
- **THEN** bar 12 is marked as the start position

### Requirement: Score zoom
The score SHALL open fitted so the staves (not the highest and lowest notes of the whole piece) fill the available height. The user SHALL be able to zoom in and out with buttons and with a two-finger pinch, reset to the fitted size, and pan vertically when zoomed so notes far above or below the staves stay reachable. The zoom level SHALL be remembered per score.

#### Scenario: Default fits the staves
- **WHEN** a piece with notes far above the treble staff is opened
- **THEN** both staves fill the score area's height and the extreme notes can be reached by swiping vertically

#### Scenario: Zoom with buttons
- **WHEN** the user taps zoom in
- **THEN** the score grows, stays centred on the same bar, and follow-scrolling still works horizontally

#### Scenario: Pinch to zoom
- **WHEN** the user pinches outwards on the score
- **THEN** the score grows around the pinch point, and only the score zooms, not the page

#### Scenario: Reset zoom
- **WHEN** the user taps the zoom reset control
- **THEN** the score returns to fitting the staves

#### Scenario: Vertical pan doesn't stop follow
- **WHEN** the user swipes the score vertically during playback
- **THEN** auto-follow continues

### Requirement: Playback cursor
The score SHALL show a cursor: a clearly visible box spanning both staves around the notes at the current position. It SHALL step from one note onset to the next during playback, and when stopped or paused it SHALL rest on the note where playback will continue. During a rest with no new note in the current bar, it SHALL sit at the start of that bar.

#### Scenario: Cursor follows the notes
- **WHEN** playback reaches a chord
- **THEN** the cursor box surrounds that chord's noteheads in both staves until the next note starts

#### Scenario: Cursor shows the start point
- **WHEN** the user taps bar 12 while stopped
- **THEN** the cursor moves to the first note of bar 12
