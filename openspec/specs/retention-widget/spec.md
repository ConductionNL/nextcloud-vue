# retention-widget Specification

## Purpose

TBD - created by archiving change retention-expected-per-field. Update Purpose after archive.

## Requirements

### Requirement: Each expected field is judged on its own

With `content.expected` set, CnRetentionWidget SHALL judge the appraisal, the retention period and the selection list row of the candidate rules each on its own: a value every rule shares SHALL be shown, and a field the rules differ on SHALL read "Depends on the result". When the rules name a selection list row, the row SHALL be shown on an open record; an agreed row SHALL be resolved through `expected.selectionListLookup` when configured, and SHALL be shown as stored when there is no lookup or it fails.

#### Scenario: the result types share the appraisal but not the period
- **GIVEN** an open Woo case whose four result types all say `vernietigen`, with `P5Y` or `P1Y` and three different selection list rows
- **WHEN** the Archiving card renders
- **THEN** it SHALL show Appraisal "Destroy", Retention period "Depends on the result" and Selection list rule "Depends on the result"

#### Scenario: the result types share the selection list row
- **GIVEN** result types that name the same selection list row and a lookup that answers code `6.1`, name `Ingewilligd`
- **WHEN** the Archiving card renders
- **THEN** Selection list rule SHALL read "6.1, Ingewilligd"
