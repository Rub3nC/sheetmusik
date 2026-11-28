# Spec Delta

## ADDED Requirements

### Requirement: Control bar never scrolls
The practice view's control bar SHALL fit within the screen width without horizontal scrolling or clipping at any viewport size and in any state, including during loop selection and with long loop labels. Controls that do not fit SHALL be reachable through a "More" menu in the bar.

#### Scenario: Phone in landscape
- **WHEN** the practice view is open in a 774 × 253 CSS px viewport (Chrome on the reference phone in landscape) with a loop set
- **THEN** every control is visible in the bar, the bar does not scroll, and no More menu is shown

#### Scenario: Portrait
- **WHEN** the practice view is open in a 369 px wide viewport
- **THEN** the bar does not scroll, a More menu is shown, and every control missing from the bar can be used from that menu

#### Scenario: Long loop label
- **WHEN** a loop of bars 12–14 is set on a viewport where the bar is nearly full
- **THEN** the bar still does not scroll; the lowest-priority control that no longer fits moves into the More menu

#### Scenario: Selecting a loop
- **WHEN** the user starts choosing loop bars
- **THEN** the instruction to tap the first and last bar appears over the score, and the bar's width does not change

### Requirement: Overflow order
When the control bar runs out of room, controls SHALL leave the bar in this order: the score title, the zoom controls, the full-screen control, the note-names and metronome controls, then return-to-start and clear-loop. Last, on very narrow bars, the loop on/off switch SHALL move into the menu and the loop button SHALL show only its icon. Back, play/pause, tempo and the loop button SHALL always stay in the bar.

#### Scenario: Medium width
- **WHEN** the bar has room for everything except the title, zoom and full-screen controls
- **THEN** the title is hidden, zoom and full screen are in the More menu, and note names and the metronome stay in the bar

#### Scenario: Portrait on the reference phone
- **WHEN** the bar is 369 px wide with a loop set
- **THEN** back, play/pause, the full tempo control and an icon-only loop button stay in the bar, and the menu also offers a "Loop on" checkbox

#### Scenario: Settings stay usable from the menu
- **WHEN** the note-names and metronome controls are in the More menu
- **THEN** the menu shows the note-names toggle and the metronome, count-in and accent switches with their current state, and changing them takes effect as from the bar

### Requirement: Icons instead of emoji
Controls SHALL show icons from one consistent SVG icon set and SHALL NOT use emoji or pictographic symbols as icons. Every control that shows only an icon SHALL have an accessible name.

#### Scenario: Icon-only controls
- **WHEN** the library and practice views are open
- **THEN** no button shows an emoji, and every button without visible text has an accessible name such as "Play", "Zoom in" or "Delete Canon in D"
