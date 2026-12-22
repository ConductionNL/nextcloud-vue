# kpi-card-family Specification

## Purpose

The four "one number" widgets (CnDeltaWidget, CnGaugeWidget, CnStatWidget, CnStatsBlockWidget) read as one family on a dashboard: the same label and number in the same place, at the same size, with the same padding (nextcloud-vue#3225).

## Requirements

### Requirement: The one-number widgets share the board tile

Under the board look (`cnLook: board`), CnDeltaWidget, CnGaugeWidget, CnStatWidget and CnStatsBlock (so CnStatsBlockWidget) MUST draw the stacked board KPI tile (`cn-kpi-card--stacked cn-kpi-card--board`) when the widget names no layout: no icon circle, the label muted at 14px/400 above the number, the number at 28px/700 in the text colour, the board tile's padding, and the content set from the top of the card. The gauge MUST show its percentage as that number, with its bar and "value / target" below it. A widget that names a layout (`vertical`, `horizontal`, or CnStatsBlock's `vertical` / `horizontal` props) MUST keep it, and the Nextcloud look MUST keep each widget's own layout.

#### Scenario: Launchpad's four number cards

- **GIVEN** the board look and a Comparison / delta, a Gauge / utilization, a Statistic / KPI and a Statistic card widget, each in a 461 x 272px card-fit cell
- **WHEN** the dashboard renders
- **THEN** each label starts at the same offset from its cell, in the same size, weight and colour
- **AND** each number starts at the same offset, in the same size, weight and colour

#### Scenario: An explicit layout stays

- **GIVEN** the board look and a delta tile with `content.layout: "horizontal"`
- **THEN** it draws the horizontal KPI card with its icon

#### Scenario: Nextcloud look unchanged

- **GIVEN** no board look
- **THEN** the delta and the stats block draw the horizontal KPI card and the gauge its label-and-percentage head row
