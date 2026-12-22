# choice-cards Specification

## Purpose

TBD - created by archiving change board-choice-row-lines. Update Purpose after archive.

## Requirements

### Requirement: Board choice rows are as compact as drawn

In the board look a choice option's title and description SHALL be set at line height 1.2 with the option's icon on the
title line. A chosen option's fields SHALL start under its text when the option has an icon.

#### Scenario: Next step dialog
- **WHEN** the Next step dialog opens with Opschorten chosen
- **THEN** each idle option is about 60px high and Opschorten's fields start at the x of its title

### Requirement: A board choice option title is bold

In the board look a choice option title SHALL be set at weight 700.

#### Scenario: Next step dialog
- **THEN** "Opschorten" reads at weight 700

### Requirement: A refused board option keeps the dark edge on the sunken ground

In the board look a refused (disabled) choice option SHALL be edged in the dark border grey and sit on the board's
sunken ground.

#### Scenario: Next step dialog
- **GIVEN** the Next step dialog on a case that is not suspended
- **THEN** "Hervatten" is edged in the dark border grey on the sunken ground

### Requirement: Choice rows side by side are as high as the tallest

With `layout="rows"` and more than one column, an option row without details SHALL fill its grid cell, so rows on one line are as high as the tallest of them. A row with details SHALL keep its own height.

#### Scenario: two options side by side
- GIVEN CnChoiceCards with `layout="rows"`, `columns` 2 and two options, one with a two-line description
- WHEN it renders
- THEN both rows are as high as the two-line one
