# graph-canvas-check-strip Delta: graph-canvas-check-strip

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [graph-canvas-check-strip](../../)

## ADDED Requirements

### Requirement: A graph canvas shows what a check found

CnGraphCanvas SHALL take `issues` (`[{ level: 'error' | 'warning', text, nodeId? }]`) and SHALL draw them above the canvas as a strip with `role="status"`: a title counting errors and warnings (`issuesTitle` with `{errors}` and `{warnings}`, default "Check: {errors}, {warnings}."), then one line per finding, errors first, each prefixed "Error:" or "Warning:". A finding with `nodeId` SHALL be a button that fits that step into view and emits `issue-select` with its id. Without findings nothing SHALL be drawn.

#### Scenario: Findings show above the canvas, errors first

- **GIVEN** `issues` with one warning and one error
- **THEN** a status strip above the canvas counts the errors and warnings
- **AND** the error line, prefixed "Error:", comes before the warning line, prefixed "Warning:"

#### Scenario: A finding on a step brings it into view

- **GIVEN** a finding with `nodeId` "step-2"
- **WHEN** the person chooses it
- **THEN** the canvas fits that step into view and emits `issue-select` with "step-2"

#### Scenario: No findings, no strip

- **GIVEN** no `issues`
- **THEN** nothing is drawn above the canvas
