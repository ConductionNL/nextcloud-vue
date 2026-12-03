# detail-page Delta: next-step-field-from-record

**Status**: proposed
**Scope**: nextcloud-vue

## Purpose

Let a record type's own "what now" steps say which field they are keyed on.

## ADDED Requirements

### Requirement: The record may name the field its stages are keyed on

When the value `nextStep.stagesFrom` reads is an object with `stages` and a non-empty string `field`,
CnDetailPage SHALL read the "what now" card's stage for that record from `field` instead of
`nextStep.field` / `stageField`. A bare stages map, an object without `field`, or no value at the path
SHALL keep the declared field. `primaryActionByStage` SHALL keep reading `stageField`.

#### Scenario: A complaint's hearing has its own card

- **GIVEN** `nextStep: { stagesFrom: "@context.caseType.nextStep", stages: {…} }`, `stageField: "statusRole"`, and a case type whose `nextStep` is `{ field: "statusStage", stages: { hoorgesprek: {…} } }`
- **WHEN** a case of that type with `statusRole: "in-progress"` and `statusStage: "hoorgesprek"` opens
- **THEN** the card is the case type's `hoorgesprek` stage

#### Scenario: A bare map keeps the declared field

- **GIVEN** a case type whose `nextStep` is a bare stages map
- **WHEN** a case of that type opens
- **THEN** the card's stage is read from the declared field, as before
