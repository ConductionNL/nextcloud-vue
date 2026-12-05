# calendar-agenda-marked-layout Specification

## Purpose

TBD - created by archiving change calendar-agenda-marked-layout. Update Purpose after archive.

## Requirements

### Requirement: An agenda can draw as a marked list
With `content.agendaLayout: 'marked'` the calendar widget MUST draw each event as one row: a bar at the row's start in
the event's colour (the theme's row-mark colour without one), a bold title that opens with the event's start time
(a later day's weekday before it), and the event's place below. It MUST NOT draw a time column or day headings.
Every other `agendaLayout` value MUST draw as before.

#### Scenario: a KCC agenda beside a row-marked work list
- GIVEN an Agenda placement with `agendaLayout: 'marked'` and an event "weekstart team registratie" at 09:30 in "kamer 3.08"
- WHEN the widget draws today's events
- THEN the row reads "09:30 weekstart team registratie" with "kamer 3.08" below
- AND a bar marks the row's start, the text starting after it as in the work list beside it
