# calendar-start-list-vars Specification

## Purpose

TBD - created by archiving change calendar-start-list-vars. Update Purpose after archive.

## Requirements

### Requirement: The start-time list takes its rows and type from CSS variables

When `content.agendaLayout` is `start`, CnCalendarWidget SHALL read the time column width, the column gap, the row
padding, the space between rows, the line height, the time's colour, size and weight, the space between title and
place, the title's size and weight and the place's size from `--cn-calendar-start-*` custom properties. Each fallback
SHALL be the value the list used before, so a page that sets none SHALL render as before. The other agenda layouts
SHALL NOT read them.

#### Scenario: No variable set

- **GIVEN** an agenda placement with `agendaLayout: 'start'` and no `--cn-calendar-start-*` set
- **THEN** rows keep a 48px time column, 12px gap, 10px 0 padding and a 14px semibold time

#### Scenario: A placement sets the board's rows

- **GIVEN** a placement whose `styleConfig.cssVars` sets `--cn-calendar-start-row-padding: 12px 0`,
  `--cn-calendar-start-row-gap: 4px`, `--cn-calendar-start-time-width: 46px`, `--cn-calendar-start-time-size: 13px`,
  `--cn-calendar-start-time-weight: 500`, `--cn-calendar-start-title-weight: 500` and `--cn-calendar-start-text-gap: 2px`
- **THEN** the start-time rows draw with those values and the other layouts are unchanged
