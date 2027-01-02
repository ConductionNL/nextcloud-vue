## ADDED Requirements

### Requirement: A chart takes its series from the endpoint answer

`endpointSource.seriesFrom` SHALL name, in the payload after `responsePath`, an array of `{ name, data }`. The chart
SHALL draw one series per entry with that name and those values, against the categories at `labelsPath`. A manifest
that sets both `seriesFrom` and `series[]` SHALL be refused.

#### Scenario: Three columns

- **GIVEN** a chart widget whose `endpointSource` sets `seriesFrom` and `labelsPath`
- **WHEN** the endpoint answers with three `{ name, data }` series
- **THEN** the chart shows three series with those names and values

#### Scenario: The answer changes

- **GIVEN** the same widget
- **WHEN** the endpoint later answers with a different number of series
- **THEN** the chart shows that number of series

#### Scenario: Both mappings

- **GIVEN** a widget that sets `seriesFrom` and `series[]`
- **WHEN** the manifest is validated
- **THEN** it is refused
