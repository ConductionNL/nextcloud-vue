# date-cell-dot-longdate Specification

## Purpose

TBD - created by archiving change date-cell-dot-longdate. Update Purpose after archive.

## Requirements

### Requirement: A date cell can lead with a dot
The `date` cell widget with `widgetProps.marker: 'dot'` MUST render its date with the `cn-cell-renderer__date--dot`
class (an 8px dot in the text colour before the text); without it the class MUST be absent.

#### Scenario: Overdue term as a status line
- GIVEN a Termijn column with `widget: 'date'`, `widgetProps.due` and `marker: 'dot'`
- WHEN a row is 22 days overdue
- THEN the cell reads "22 dagen te laat" in the error tone with the dot class

#### Scenario: Option off
- GIVEN a date cell without `marker`
- THEN the dot class is absent

### Requirement: A due label can write the month out
A due label MUST replace `{longdate}` with the date's day and full month name ("3 december"), and keep `{date}` as the
short date.

#### Scenario: Upcoming term as a date
- GIVEN `upcomingLabel: { one: '{longdate}', other: '{longdate}' }` and a deadline on 3 December, today 2 December
- THEN the cell reads "3 december"
