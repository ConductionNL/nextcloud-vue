# calendar-widget Specification

## Purpose

TBD - created by archiving change showcase-widget-looks. Update Purpose after archive.

## Requirements

### Requirement: the agenda list can show start times only

With `content.agendaLayout: "start"` the agenda MUST draw as the list layout with each event's start time alone in a 48px column, 12px from a bold title and its place, rows 9px apart.

#### Scenario: day plan
- GIVEN an event from 07:30 to 08:00 and `agendaLayout: "start"`
- THEN its row reads 07:30 beside the bold title and its place

### Requirement: Marked agenda rows can be coloured by rule
With `agendaLayout: 'marked'`, CnCalendarWidget SHALL colour a row's bar by the first `content.markVariantWhen` rule
whose `field` (location or title) contains `contains`, case-insensitive, using `--cn-calendar-mark-<variant>`.

#### Scenario: a counter appointment
- GIVEN the rule `{ field: 'location', contains: 'balie', variant: 'counter' }`
- AND an event at "Balie 2"
- THEN its bar is `var(--cn-calendar-mark-counter, ...)`

#### Scenario: no rule matches
- GIVEN an event at "Room 3.08" and no matching rule
- THEN its bar keeps the calendar colour (or the theme's row-mark colour)

#### Scenario: an unsafe variant name
- GIVEN a rule whose variant is not `^[a-z0-9-]+$`
- THEN the rule is ignored

### Requirement: An empty agenda names its window in words
A calendar widget in agenda view that finds no events SHALL say "No events today" for `daysAhead: 0`, "No events today
or tomorrow" for `daysAhead: 1`, and "No events in the next {n} days" for 2 or more, so no reader sees "the next 1 days".

#### Scenario: one day ahead
- GIVEN an agenda with `daysAhead: 1` and no events today or tomorrow
- WHEN it renders in Dutch
- THEN it reads "Geen afspraken vandaag of morgen"
