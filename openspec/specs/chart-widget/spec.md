# chart-widget Specification

## Purpose

TBD - created by archiving change board-bar-list-rows. Update Purpose after archive.

## Requirements

### Requirement: a board bar list stands its rows as the board draws them

In the board look a chart's bar list row MUST carry no button margin and MUST be set at 14px with the normal line height, so the rows stand 27px apart with the list's 10px gap.

#### Scenario: DqDashboard "Zaken per status"
- GIVEN the bar list of five statuses in the board look
- THEN consecutive rows stand 27px apart

### Requirement: A ring legend can carry each slice's value

A pie or donut `CnChartWidget` with `legendValues: true` SHALL write each legend entry as the slice's name followed by its value in the chart's value format. The name SHALL be written as text, never as markup. Without `legendValues` the legend SHALL stay as it was.

#### Scenario: Requests by category
- **GIVEN** a donut with labels "Afval" and "Parkeren", series 18 and 12, and `legendValues: true`
- **THEN** the legend SHALL read "Afval 18" and "Parkeren 12"

#### Scenario: A name with markup
- **GIVEN** a slice named "<b>Parkeren</b>"
- **THEN** the legend SHALL show the angle brackets as text

@e2e exclude An options mapping; the unit test reads the legend formatter of the mounted chart.

### Requirement: A chart's reference group labels come from one read

A chart whose `groupBy.reference` resolves group keys to labels SHALL read the referenced objects of all its groups in
one list request: by `_ids` when the keys are object ids, and filtered on `reference.keyField` when the reference names
another key field. A key missing from an answered `keyField` read SHALL show the raw key without a further request; a
key missing from an `_ids` read, and every key of a failed list read, SHALL be read on its own as before.

#### Scenario: categories keyed on their key field
- GIVEN a chart grouped by `category` with `reference: { schema: "ticketCategory", keyField: "key", labelField: "name" }`
- WHEN the chart loads with three group keys
- THEN one `GET objects/{register}/ticketCategory?key[]=...` request is sent and no `ticketCategory/<key>` read
- AND each group shows the matching category's name, or its raw key when no category has it

### Requirement: A chart canvas does not scroll

The chart widget's canvas box SHALL NOT be a scroll region, and the drawn chart SHALL end inside the box.

#### Scenario: Three report charts

- **GIVEN** a bar, a line and a donut chart with a fixed height in a 518px card
- **WHEN** they render
- **THEN** no canvas box is a scroll region, none draws a scrollbar, and each drawn chart ends inside its box
