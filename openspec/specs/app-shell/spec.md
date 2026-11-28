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
