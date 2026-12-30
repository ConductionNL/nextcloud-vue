# board-record-card-text-past-theme-paragraph Specification

## Purpose

TBD - created by archiving change board-record-card-text-past-theme-paragraph. Update Purpose after archive.

## Requirements

### Requirement: The record card's paragraphs keep their size and ink under the theme

In the board look the record card's meta line, note and description SHALL keep their own size, weight and ink under a
theme that sets paragraphs with `!important` through its paragraph tokens.

#### Scenario: DqAanMijToegewezen

- GIVEN the thematiq theme and a covered case's card
- THEN the meta line reads 14px muted and "Voor Esra Demir, tot 30 okt" 13px semibold purple
