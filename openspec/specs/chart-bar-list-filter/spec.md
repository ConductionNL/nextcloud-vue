# chart-bar-list-filter Specification

## Purpose

TBD - created by archiving change chart-bar-list-filter. Update Purpose after archive.

## Requirements

### Requirement: a bar list can be drawn as a filter list

A `bar-list` chart with `barListFilter: true` MUST draw 150px labels, a 64px value column, 18px bars and rows 32px tall and 4px apart. The selected row MUST be bold with a darker bar and no ring, and the footnote MUST sit under a rule. Without it the bar list MUST keep its compact look.

#### Scenario: LpDemoDrilldown Provincies with Utrecht chosen
- GIVEN twelve provinces with Utrecht selected
- THEN the Utrecht row is bold, its bar is darker than the others, and no row has a ring

#### Scenario: DqDashboard Zaken per status
- GIVEN the bar list without `barListFilter`
- THEN it keeps 170px labels, 14px bars, 10px between rows and the ring on a selected row

### Requirement: a bar list can show its total

A `bar-list` chart with `barListTotal` MUST draw a line over its rows with the words of `barListTotal`, through the host's translate, and the sum of the rows in bold where `{total}` stands. With a `groupBy.limit` the sum MUST cover every group, not only the drawn rows.

#### Scenario: LpDemoDrilldown Gemeenten
- GIVEN 26 municipalities with 4.231 reports and `groupBy.limit: 10`
- THEN ten rows are drawn and the line reads "Totaal 4.231 meldingen"
