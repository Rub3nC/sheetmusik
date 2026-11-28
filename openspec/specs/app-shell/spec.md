# app-shell Specification

## Purpose
Packages the player as an installable, offline-capable app suited to a phone in landscape on a piano's music stand.

## Requirements

### Requirement: Installable on Android
The system SHALL be installable to the Android home screen from Chrome. Once installed, it SHALL launch full-screen without browser chrome.

#### Scenario: Install
- **WHEN** the user installs the app from Chrome on Android and launches it from the home screen
- **THEN** it opens full-screen with its own name and icon

### Requirement: Works offline
After the first successful load, the system SHALL work fully without a network connection, including score rendering and piano sound.

#### Scenario: Airplane mode
- **WHEN** the phone is in airplane mode and the user opens a library score and presses play
- **THEN** the score renders and plays with piano sound

### Requirement: Landscape practice layout
The practice view SHALL be laid out for a phone in landscape. A compact control bar sits at the top, the score in the middle, and the keyboard at the bottom. Controls SHALL be at least 44×44 CSS px.

#### Scenario: Landscape on phone
- **WHEN** the practice view is open on a phone held in landscape
- **THEN** the controls, score line, and keyboard are all visible at once without page scrolling

#### Scenario: Portrait hint
- **WHEN** the practice view is open in portrait
- **THEN** the system suggests rotating to landscape, and the view remains usable

### Requirement: Screen stays awake
While the practice view is open, the system SHALL keep the screen from dimming or locking, and release this when the user leaves the practice view.

#### Scenario: Long practice
- **WHEN** the practice view stays open with no touches for longer than the phone's screen timeout
- **THEN** the screen remains on

### Requirement: Audio starts on first interaction
The system SHALL prepare audio on the user's first tap, so the first press of play sounds without noticeable delay. It SHALL show a loading state until the piano samples are ready.

#### Scenario: First play
- **WHEN** the user opens a score and presses play for the first time
- **THEN** sound starts once samples are loaded, and a loading indicator is shown until then

### Requirement: Full-screen toggle
The practice view SHALL offer a full-screen control that hides the browser and system bars and, where allowed, locks the orientation to landscape. Tapping it again (or the system back gesture) SHALL leave full screen. The control SHALL be hidden when the app already runs full screen as an installed app.

#### Scenario: Enter full screen in the browser
- **WHEN** the user taps the full-screen control in Chrome
- **THEN** the browser address bar and system status bar are hidden and the score, controls, and keyboard resize to use the whole screen

#### Scenario: Leave full screen
- **WHEN** the user taps the control again while in full screen
- **THEN** the browser returns to normal and the layout resizes back

### Requirement: Control bar never scrolls
The practice view's control bar SHALL fit within the screen width without horizontal scrolling or clipping at any viewport size and in any state, including during loop selection and with long loop labels. Controls that do not fit SHALL be reachable through a "More" menu in the bar.

#### Scenario: Phone in landscape
- **WHEN** the practice view is open in a 774 × 253 CSS px viewport (Chrome on the reference phone in landscape) with a loop set
- **THEN** the bar does not scroll, the zoom controls are in the More menu, and every other control is visible in the bar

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
When the control bar runs out of room, controls SHALL leave the bar in this order: the score title, the zoom controls, the full-screen control, the note-names, hand and metronome controls, then return-to-start and clear-loop. Last, on very narrow bars, the loop on/off switch SHALL move into the menu and the loop button SHALL show only its icon. Back, play/pause, tempo and the loop button SHALL always stay in the bar.

#### Scenario: Medium width
- **WHEN** the bar has room for everything except the title, zoom and full-screen controls
- **THEN** the title is hidden, zoom and full screen are in the More menu, and note names, the hand control and the metronome stay in the bar

#### Scenario: Portrait on the reference phone
- **WHEN** the bar is 369 px wide with a loop set
- **THEN** back, play/pause, the full tempo control and an icon-only loop button stay in the bar, and the menu also offers a "Loop on" checkbox

#### Scenario: Settings stay usable from the menu
- **WHEN** the note-names, hand and metronome controls are in the More menu
- **THEN** the menu shows the note-names toggle, the hand choice (Both, Right, Left) and the metronome, count-in and accent switches with their current state, and changing them takes effect as from the bar

#### Scenario: Phone in landscape with a loop
- **WHEN** the practice view is 774 px wide with a loop set
- **THEN** the hand control is in the bar and the zoom controls are in the More menu

### Requirement: Icons instead of emoji
Controls SHALL show icons from one consistent SVG icon set and SHALL NOT use emoji or pictographic symbols as icons. Every control that shows only an icon SHALL have an accessible name.

#### Scenario: Icon-only controls
- **WHEN** the library and practice views are open
- **THEN** no button shows an emoji, and every button without visible text has an accessible name such as "Play", "Zoom in" or "Delete Canon in D"
