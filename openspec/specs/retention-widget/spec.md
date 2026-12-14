# retention-widget Specification

## Purpose

How CnRetentionWidget shows a record's retention: its outcome, legal hold and transfer.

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

### Requirement: An open record shows the outcome its type expects

With `content.expected` set, CnRetentionWidget SHALL read the candidate rules of a record that OpenRegister has not nominated yet, and SHALL show the appraisal, retention period and selection list row they agree on. When the rules disagree it SHALL say the outcome depends on the result. When the rules cannot be read it SHALL show the plain pending facts. The disposal date SHALL stay "decided when it closes".

#### Scenario: every result type destroys after five years
- **GIVEN** an open case whose type's result types all say `vernietigen` after `P5Y`
- **WHEN** the Archiving card renders
- **THEN** it SHALL show Appraisal "Destroy" and Retention period "5 years after the decision"

#### Scenario: the result types disagree
- **GIVEN** result types that destroy and keep
- **WHEN** the Archiving card renders
- **THEN** Appraisal SHALL read "Depends on the result"

### Requirement: The legal hold and the e-Depot transfer are sections

With `content.legalHold` the widget SHALL list the record's active legal holds, or say no legal hold applies. With `content.transfer` it SHALL say whether the record goes to the e-Depot, from the stored appraisal or else the expected one.

#### Scenario: no hold, destroyed
- **GIVEN** an open case without holds whose type destroys it
- **WHEN** the Archiving card renders
- **THEN** it SHALL read "No legal hold" and "Not applicable" for the transfer

### Requirement: An archiving fact is a label over its value

The archiving card SHALL draw each fact as a label over its value, aligned to the card's start, whatever the server styles a definition list with. In the board look its section titles SHALL be 15px at weight 600.

#### Scenario: an open case's Archiving tab
- **GIVEN** a case that is not closed
- **WHEN** the Archiving tab shows Waardering, Bewaartermijn and Archiefactiedatum
- **THEN** each label SHALL start at the value's left edge, directly above it
