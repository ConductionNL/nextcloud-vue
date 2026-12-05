# calendar-widget Specification

## Purpose

TBD - created by archiving change showcase-widget-looks. Update Purpose after archive.

## Requirements

### Requirement: the agenda list can show start times only

With `content.agendaLayout: "start"` the agenda MUST draw as the list layout with each event's start time alone in a 48px column, 12px from a bold title and its place, rows 9px apart.

#### Scenario: day plan
- GIVEN an event from 07:30 to 08:00 and `agendaLayout: "start"`
- THEN its row reads 07:30 beside the bold title and its place
