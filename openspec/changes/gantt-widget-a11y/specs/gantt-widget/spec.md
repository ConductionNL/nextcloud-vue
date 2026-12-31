## ADDED Requirements

### Requirement: A bar's dependencies are available to assistive technology

#### Scenario: A bar is described by the records it waits on
- GIVEN a Gantt with `dependsOnField` where record B waits on record A
- WHEN a screen reader reads B's bar
- THEN its accessible description names A ("waits on Design")

#### Scenario: An arrow meets a collapsed group at the summary bar's edge
- GIVEN a collapsed group whose records have dependencies outside the group
- WHEN the chart draws the arrows
- THEN an arrow starts or ends at the summary bar's edge

#### Scenario: A saved move is announced in plain words
- GIVEN a saved move
- WHEN it is announced
- THEN the English text reads "{name} now runs from {from} to {to}"
