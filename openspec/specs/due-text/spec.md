---
status: reviewed
---

# Due text Specification

## Purpose

A due date can read today as overdue, near days by name, and a finished deadline as done.

---

## Requirements

### Requirement: A due date can read today as overdue, near days by name, and a finished deadline as done

With `todayTone: "danger"` a due date of today SHALL be drawn in the overdue tone. With `nearWithin: n` a due date
tomorrow SHALL read "Tomorrow" (or `tomorrowLabel`) and a date 2 to n days ahead SHALL read its weekday and date. With
`activeWhen` and `inactiveLabel`, a row where the condition does not hold SHALL read the label with `{date}` filled by
the short date, in the muted tone. Without these options the due text SHALL read as before.

#### Scenario: DqTaken deadlines

- **GIVEN** today is Wednesday 7 October and `{ todayTone: "danger", nearWithin: 6, soonWithin: 2, activeWhen: { field: "isTerminal", equals: false }, inactiveLabel: "Done on {date}" }`
- **THEN** a task due today reads "Vandaag" in red, one due on the 8th "Morgen" in orange, one due on the 9th
  "Vrijdag 9 okt" in orange, one due on the 14th "14 okt", and a finished task due on the 6th "Klaar op 6 okt" in grey

### Requirement: A due date reads as text with a tone

A record-list row with `due` and a `date` column with `widgetProps.due` SHALL
draw the field as text: a date before today reads "N days overdue" (or
`overdueLabel`) in the danger tone, today reads "Due today" (or `todayLabel`), a
day still to come reads the relative date ("tomorrow", then the short date), and
an empty field reads `emptyText` in the muted tone, or nothing without it. Texts
go through the host's translate; `{count}` in `overdueLabel` is the number of days.

#### Scenario: Overdue

- **GIVEN** a row whose deadline was three days ago, for a Dutch reader
- **WHEN** the row renders with `due: { field: "deadline" }`
- **THEN** it reads "3 dagen te laat" in the danger colour
- @e2e e2e/due-text.e2e.js

#### Scenario: Today and empty

- **GIVEN** one row due today and one without a deadline, with `emptyText: "Geen deadline"`
- **WHEN** the rows render
- **THEN** they read "Vandaag" and "Geen deadline"
- @e2e e2e/due-text.e2e.js

#### Scenario: A table cell

- **GIVEN** a date column with `widgetProps: { due: { emptyText: "Geen deadline" } }`
- **WHEN** a cell holds a date three days ago
- **THEN** it reads "3 dagen te laat" with the error tone, and the tooltip holds the full date
- @e2e e2e/due-text.e2e.js

### Requirement: A due text names the date and a done row

`{date}` in `overdueLabel`, `todayLabel` and `upcomingLabel` SHALL be the short due date. With `doneField`, a row whose done date is set SHALL read `doneLabel` (default "{date}") in the `muted` tone instead of the term, `{date}` the done date and `{value}` the row's `doneValueField` through `doneValueLabels`; an empty value SHALL drop a trailing separator. CnRecordListWidget SHALL pass the row.

#### Scenario: a done row

- **GIVEN** a due text with `doneField` on a row whose done date is set
- **WHEN** it renders
- **THEN** it reads `doneLabel` in the muted tone with the done date as `{date}`
