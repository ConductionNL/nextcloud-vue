# flow-board-test-button-first Specification

## Purpose

TBD - created by archiving change flow-board-test-button-first. Update Purpose after archive.

## Requirements

### Requirement: The flow board header starts with the test button

The flow board SHALL draw its header actions as test with a record, the active switch, Check, Run (where shown), the
buildiq square and Save.

#### Scenario: dossiq's case type flow

- **GIVEN** a flow page with `testSubject` on cases
- **THEN** the header reads Testen met een zaak, Actief, Controleren, buildiq, Opslaan
