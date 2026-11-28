# score-library Specification

## Purpose
Lets the user bring MusicXML scores onto the phone and keep a personal, on-device library of pieces to practice.

## Requirements

### Requirement: Import MusicXML files
The system SHALL let the user pick a MusicXML file from the device (uncompressed `.musicxml`/`.xml` or compressed `.mxl`) and add it to the library.

#### Scenario: Import an uncompressed MusicXML file
- **WHEN** the user picks a valid `.musicxml` file
- **THEN** the score appears in the library under its title from the file

#### Scenario: Import a compressed MXL file
- **WHEN** the user picks a valid `.mxl` file
- **THEN** the system extracts the contained score and adds it to the library

#### Scenario: Title missing from file
- **WHEN** the imported file has no work or movement title
- **THEN** the library entry uses the file name without its extension as the title

### Requirement: Reject invalid files
The system SHALL refuse files that cannot be parsed as a score and tell the user why, without changing the library.

#### Scenario: Unparseable file
- **WHEN** the user picks a file that is not valid MusicXML
- **THEN** the system shows an error message naming the file and the library is unchanged

### Requirement: Persist library on device
The system SHALL store imported scores on the device so they remain available after the app is closed, and without a network connection.

#### Scenario: Library survives restart
- **WHEN** the user imports a score, closes the app, and reopens it while offline
- **THEN** the score is still listed and opens normally

### Requirement: List and open scores
The system SHALL show the library as a list of titles, ordered by most recently opened first, and open a score when the user taps it.

#### Scenario: Open a score
- **WHEN** the user taps a score in the library
- **THEN** the practice view opens with that score loaded

#### Scenario: Empty library
- **WHEN** the library has no scores
- **THEN** the system shows an empty state with an import action

### Requirement: Delete scores
The system SHALL let the user delete a score from the library after confirming.

#### Scenario: Delete a score
- **WHEN** the user chooses delete on a score and confirms
- **THEN** the score is removed from the library and from device storage

### Requirement: Remember practice settings per score
The system SHALL remember each score's last tempo percentage, loop range, and note-name toggle, and restore them when the score is reopened.

#### Scenario: Settings restored
- **WHEN** the user sets tempo to 70% and loops bars 4–7, then closes and reopens that score
- **THEN** tempo is 70% and the loop range is bars 4–7
