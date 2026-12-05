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

### Requirement: A record shows its stored retention

The `retention` detail widget SHALL read the record fresh from OpenRegister and SHALL show only what `@self._retention` and `@self.archived` hold, deriving nothing. It SHALL show an error with a retry when the read fails. A record without a nomination SHALL show that it is decided at closure; a nomination with status `unnominatable` SHALL show a warning with its reason. When `statusField` is configured, a mismatch with `@self.archived` SHALL be shown. An admin or a member of `archivistGroups` SHALL be able to ask for a recomputation with a reason; others SHALL see the control disabled.

#### Scenario: A decided case

- **GIVEN** a closed case whose `@self._retention` holds appraisal destroy and disposal date 2033-03-01
- **WHEN** its Archiving tab opens
- **THEN** the widget shows those facts and the rule that decided them

#### Scenario: OpenRegister cannot be read

- **GIVEN** the object read fails
- **THEN** the widget shows an error with a retry, not an empty block
