# endpoint-notice Specification

## Purpose

TBD - created by archiving change endpoint-quiet-refusal. Update Purpose after archive.

## Requirements

### Requirement: A refusal can be a quiet line in the page's own words

CnEndpointNotice SHALL render a refused read (401/403) as a muted line with the
`refusedText` sentence, without the server's sentence or a warning card, when
`refusedText` is non-empty. Without `refusedText` it SHALL render the warning
card as before. A failed read that is not a refusal SHALL keep its error card.
CnChartWidget SHALL pass `endpointSource.refusedLabel`, translated by the host,
as `refusedText`.

#### Scenario: A team lead without the reporting role

- **GIVEN** a chart with `endpointSource.refusedLabel` "Je hebt geen toegang tot deze cijfers."
- **WHEN** the endpoint answers 403
- **THEN** the card shows that sentence as a muted line and no warning card

#### Scenario: No label set

- **GIVEN** a chart without `refusedLabel`
- **WHEN** the endpoint answers 403
- **THEN** the card shows the server's sentence in a warning card, as before
