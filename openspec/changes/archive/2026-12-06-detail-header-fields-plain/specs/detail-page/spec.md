## ADDED Requirements

### Requirement: A detail header can draw its fields as one plain line

A detail page with `headerFieldsPlain: true` SHALL draw its header fields as one line of muted text with a middle dot between the values and no chip frames. A header field with a `text` template SHALL show that template filled from the record, as `headerMeta` fills it, and SHALL show nothing when no token has a value. A steps field whose `widgetProps.text` is set SHALL show that template with `{current}`, `{total}` and `{name}` filled as its visible label, while the screen-reader sentence keeps the full facts. Both templates SHALL go through the page's translate function.

#### Scenario: The KVK case header line
- **GIVEN** a case page with `headerFieldsPlain: true` and `headerFields: ["identifier", { key: "step", format: "steps", widgetProps: { ..., text: "stap {current} van {total}" } }, { key: "assignee", text: "behandelaar {assignee|user}" }]`
- **WHEN** it renders case HR-2026-0349 on step 4 of 5, assigned to Lotte de Graaf
- **THEN** the pills row SHALL read "HR-2026-0349 · stap 4 van 5 · behandelaar Lotte de Graaf" as kvk/DqCaseAnnualAccounts draws it

#### Scenario: Nothing declared
- **GIVEN** a detail page without `headerFieldsPlain` and without `text` on its fields
- **THEN** the header fields SHALL render as chips, as before
