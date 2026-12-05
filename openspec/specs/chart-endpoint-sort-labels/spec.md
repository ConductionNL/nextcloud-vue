# chart-endpoint-sort-labels Specification

## Purpose

TBD - created by archiving change chart-endpoint-sort-labels. Update Purpose after archive.

## Requirements

### Requirement: An endpoint chart can sort its items

CnChartWidget SHALL order the items of an array endpoint answer by the first series' value when
`endpointSource.sort` is `asc` or `desc`, and keep the answer's order otherwise.

#### Scenario: Ascending
- **GIVEN** an answer with values 6.5, 1.2 and 4.1 and `sort: 'asc'`
- **WHEN** the chart renders
- **THEN** the rows read 1.2, 4.1, 6.5 with their own labels

#### Scenario: No sort
- **GIVEN** the same answer without `sort`
- **THEN** the rows keep the answer's order

### Requirement: An endpoint chart can rename its labels

CnChartWidget SHALL show `endpointSource.labels[label]`, through the host's translate, for an answered label it names,
and the answered label otherwise.

#### Scenario: A mapped label
- **GIVEN** `labels: { 'Inschrijving buitenlandse rechtspersoon': 'Buitenlandse rechtspersoon' }`
- **THEN** that row reads "Buitenlandse rechtspersoon" and the other rows keep their labels

### Requirement: A bar-list norm can be drawn without its mark

A `barNorm` with `mark: false` SHALL colour rows past the norm and draw no norm mark; without `mark` the mark is drawn
as before.

#### Scenario: Mark off
- **GIVEN** `barNorm: { value: 5, mark: false }` and a row of 6.5
- **THEN** that row is coloured over the norm and no track shows a norm mark
