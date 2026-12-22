# work-queue Specification

## Purpose

One queue of everything waiting on the reader, whatever its sources.

## Requirements

### Requirement: One queue over every source

CnWorkQueue SHALL draw the groups its source answers, each with its label, count, `closesWhen` sentence and items, and SHALL name no source itself. It SHALL name each unreadable source at the top and SHALL NOT fold it into the empty state. It SHALL hide a group until tomorrow and show it again through the `hide` and `show` urls, using the hidden groups the server answers. An item SHALL open by its `route`, its `href` or `itemHref`, else emit `open`. An overdue item SHALL be drawn as late; a covered item SHALL say for whom; a waiting item SHALL say on whom, for how long and how often chased. A failed read SHALL show an error with a retry.

#### Scenario: A morning with the calendar down

- **GIVEN** the queue answers tasks and mentions, and the calendar source as unavailable
- **WHEN** the reader opens the queue
- **THEN** both groups show, and a note says the calendar could not be read so the list is incomplete

### Requirement: A covered item says for whom and until when

A queue item marked `covered` SHALL name the colleague it is covered for by `coveredForName`, else by `coveredFor`.
When the item carries `coveredUntil`, a date, the line SHALL read "For {person}, until {date}" with the date in the
board's short form; without a readable date it SHALL read "Covering for {person}". An item that is not covered SHALL
carry no such line.

#### Scenario: A covered case with its last day
- **GIVEN** a queue item `covered: true`, `coveredForName: "Esra Demir"`, `coveredUntil: "2026-11-02"`
- **WHEN** the queue is drawn for a Dutch reader in 2026
- **THEN** the item reads "Voor Esra Demir, tot 2 nov"

#### Scenario: A covered item without a last day
- **GIVEN** a queue item `covered: true`, `coveredFor: "jan"` and no `coveredUntil`
- **WHEN** the queue is drawn
- **THEN** the item reads "Covering for jan"
