# banner-card-no-margin Specification

## Purpose

TBD - created by archiving change banner-card-no-margin. Update Purpose after archive.

## Requirements

### Requirement: A banner card draws no margin of its own

`CnBannerWidget`'s note card SHALL draw no margin, also against NcNoteCard's own `.notecard` margin.

#### Scenario: DqDashboard info line

- **THEN** the note card starts at its grid cell's content top
