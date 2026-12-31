## MODIFIED Requirements

### Requirement: The tasks card can show only today's tasks

The tasks card with `content.dueWithin: "today"` SHALL request the tasks due before the start of tomorrow in the reader's timezone, SHALL count them with the server's total, and SHALL read a date-only deadline as a local date.

#### Scenario: More tasks due today than fit the card
- **WHEN** the card has `limit: 6` and the reader has 9 open tasks due by the end of today
- **THEN** it lists 6, counts 9 and shows "+3 more"

#### Scenario: A short day is listed whole
- **WHEN** five tasks are due by today and others later
- **THEN** it lists the five and counts five

#### Scenario: A date-only deadline counts as today in the reader's timezone
- **WHEN** a task's deadline is the date-only value of today and the reader is in a timezone behind UTC
- **THEN** the task is listed as due today
