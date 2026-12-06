# header-figure-note-variant Specification

## Purpose

Synced from the archived change header-figure-note-variant.

## Requirements

### Requirement: A header figure line keeps the colour variant it asks for

CnHeaderWidget SHALL draw a figure's caption or note line in its `noteVariant` / `captionVariant` colour, and lines
without a variant in the muted text colour, all at weight 400.

#### Scenario: A note with a variant
- **GIVEN** a header figure with `note: "norm 5 werkdagen"` and `noteVariant: "success"`
- **WHEN** the header renders
- **THEN** the note is drawn in the success text colour at weight 400

#### Scenario: A note without a variant
- **GIVEN** a header figure with a note and no variant
- **THEN** the note is drawn in the muted text colour, as before
