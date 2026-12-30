# sections-child-visible-when Specification

## Purpose

A section of a `sections` widget on a detail page shows under the same condition as its widget would in the grid.

## Requirements

### Requirement: A section on a detail page follows its widget's condition

On a detail page CnSectionsWidget SHALL draw a section only while its widget's own `visibleWhen` holds, when that
condition reads a field of the record, or of a record the detail page loads beside it (`@context.<name>`, the records
its `visibilityContext` names, as a tab's `visibleWhen` reads them). While those records are still loading,
`@context` SHALL read as empty. Without a record, and for a workspace condition or one that needs a request, the
section SHALL draw as before.

#### Scenario: Board PqContactmoment

- **GIVEN** a sections widget whose section "About this request" has `visibleWhen: { field: "parentTicket", op: "notEmpty" }`
- **WHEN** the contact moment has no parent ticket
- **THEN** the section, its heading and its rule are not drawn
- **AND** on a contact moment with a parent ticket it is drawn

#### Scenario: Board DqCaseDecisions

- **GIVEN** the case page's Decisions tab with a section "Advice from a decision table" whose widget has
  `visibleWhen: { field: "@context.caseType.adviceDecisionTable", op: "notEmpty" }`
- **WHEN** the case's type names no advice decision table (a Woo request)
- **THEN** the section is not drawn
- **AND** on a case whose type names one (a Handhavingszaak) it is drawn

#### Scenario: No record

- **GIVEN** the same sections widget without a record
- **THEN** every section draws

### Requirement: A section whose widget needs a missing app is not drawn

CnSectionsWidget SHALL leave out a section whose widget's `visibleWhen` names `appInstalled` while that app is not
installed and enabled for the reader, with or without a record. A section of an app that is there draws as before.

#### Scenario: Decisions tab of a case on an install without decidiq

- **GIVEN** a sections widget whose section "Decisions" holds decidiq's integration leaf with `visibleWhen: { appInstalled: "decidiq" }`
- **WHEN** decidiq is not installed
- **THEN** that section, its heading and its rule are not drawn, so no "Decidiq not available" appears under the case's own decision
- **AND** with decidiq installed the section draws
