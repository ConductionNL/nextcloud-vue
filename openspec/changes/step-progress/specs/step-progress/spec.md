# step-progress Delta: step-progress

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [step-progress](../../)

## Purpose

Show where a record stands in its ordered steps, in a list column and in a detail header, and draw a missed step.

## ADDED Requirements

### Requirement: A step has one of four states

Given ordered steps and the id of the current one, each step SHALL be `current` when it is the current step; `missed`
when its row marks it missed (`missedField`); `done` when it lies before the current step, except that with
`missedWhenSkipped` a step before the current one without a reached date SHALL be `missed`; `missed` when it lies after
the current step and its `deadlineField` date passed (a date without a time runs to the end of that day); `todo`
otherwise. With no current step every step SHALL be `todo` unless marked or past its deadline. `missedWhenSkipped`
SHALL be `true`, or a dot path into the steps response whose value is true (so the record's own type decides).

#### Scenario: An annual account that was never filed

- **GIVEN** five steps, the case on step 4, step 2 without a reached date and `missedWhenSkipped: true`
- **WHEN** the states are computed
- **THEN** they are done, missed, done, current, todo

### Requirement: A list column can show the step progress

A column with `widget: "steps"` SHALL render CnStepProgress with the column's `widgetProps` and the row: the label
"Step {current} of {total}" (or, per `label`, the current step's name, both, or none) and one straight dot per step in
the colour of its state, taken from CSS variables. The steps SHALL come from `stepsSource` (an endpoint with the
stages widget's field names, its url resolving `@object.<field>`, `@objectId` and `@row.<field>` against the row; or a
list on the row via `field`), side statuses left out unless current. Rows resolving to the same request SHALL share it.
A row on none of the steps SHALL show a dash.

#### Scenario: A work queue

- **GIVEN** a case on its fourth of five statuses
- **WHEN** the work queue renders a `steps` column
- **THEN** the cell reads "Step 4 of 5" over five dots: three done, one current, one todo

#### Scenario: The steps have a text alternative

- **GIVEN** the case above, with step 2 missed
- **WHEN** a screen reader reaches the cell
- **THEN** it reads "Step 4 of 5, current step: Signaal aan het OM, missed: Deponering", the dots are hidden from it,
  and the visible label reads "Step 4 of 5 · 1 missed"

### Requirement: A header chip can show the step progress

A `headerFields` entry with `format: "steps"` SHALL render CnStepProgress inline for the page's record, configured by
the entry's `widgetProps`; its `key` names no property. Any `headerFields` entry MAY carry `visibleWhen`, a local
condition read off the record and its `@context.<name>` records; the chip SHALL show only while it holds.

#### Scenario: Step in the case header, for some case types

- **GIVEN** a case page with a steps chip whose `visibleWhen` reads `@context.caseType.stepProgress`
- **WHEN** a case of a type with `stepProgress: true` opens
- **THEN** the header shows "Step 4 of 5"; a case of another type shows no step chip

### Requirement: The stages widget shows a missed step

The stages widget SHALL draw a step whose state is `missed` (as above; `missedField` and `deadlineField` on its stage
source, `content.missedWhenSkipped`) in the missed colour, and SHALL put the word "Missed" beside it: in the date line of
the bars variant when the step has no date, as a note in the list variant, and under the label with a cross in the
indicator in the dot strip. The current step SHALL never be missed.

#### Scenario: Deponering not received

- **GIVEN** a jaarrekening case on "Signaal aan het OM" and its "Deponering" step never reached
- **WHEN** the bars variant renders with `missedWhenSkipped: true`
- **THEN** the Deponering bar is red and reads "Missed"
