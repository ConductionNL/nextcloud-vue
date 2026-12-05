# tabs-widget

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [tabs-widget-visible-if](../../changes/archive/2026-12-05-tabs-widget-visible-if/)

## Purpose

A tab of `CnTabsWidget` can carry a visibility condition so an empty panel is
absent (finding A33 of the dossiq round 2 analysis). The manifest validator
checks a local condition's field against the page schema when the caller
supplies the object schemas (`validateManifest(manifest, { schemas })`).

## Requirements

### Requirement: A tab may declare a visibility condition

The manifest v2 schema SHALL accept `visibleWhen` on a `tabs` widget tab
entry as a `$ref` to the existing `#/$defs/visibleWhen` predicate. A
local-mode predicate SHALL name a property of the page schema; the validator
SHALL fail otherwise, naming the tab id. A tab without the key SHALL always
render.

#### Scenario: Source-mode condition validates

- **GIVEN** a tab with `visibleWhen: { source: { register: "r", schema: "role", filter: { case: "@objectId" } }, field: "@total", op: "gt", value: 0 }`
- **WHEN** the manifest is validated
- **THEN** validation passes

#### Scenario: Unknown field refused

- **GIVEN** a tab with `visibleWhen: { field: "nope", op: "eq", value: 1 }` on a schema without `nope`
- **WHEN** the manifest is validated
- **THEN** validation fails naming the tab id and the field

@e2e exclude schema and validator change, unit-tested via jest, no browser surface.

### Requirement: A hidden tab is absent, not empty

`CnTabsWidget` SHALL evaluate a local-mode condition on every page object
change and a source-mode condition once on mount and after a write reported
through the workspace context. A tab whose condition is false SHALL NOT render
in the strip. A tab whose source condition is pending SHALL render disabled
with a loading state.

#### Scenario: No participants, no tab

- **GIVEN** a Participants tab with a source condition over `role` rows and a case with zero roles
- **WHEN** the widget renders and the count answers 0
- **THEN** the strip has no Participants tab

#### Scenario: A write brings the tab back

- **GIVEN** the same case and a role added through an object-list widget on the page
- **WHEN** the widget reports the write
- **THEN** the count re-runs and the Participants tab appears

#### Scenario: Field condition follows the object

- **GIVEN** a Decision tab with `visibleWhen: { field: "decision", op: "ne", value: null }` and an object whose `decision` is null
- **WHEN** the object gains a decision
- **THEN** the Decision tab appears without a reload

@e2e include Open a case detail with a conditional Participants tab and no roles; assert the tab is absent; add a role through the page; assert the tab appears.

### Requirement: The active tab is always a visible tab

When the active tab's condition turns false, `CnTabsWidget` SHALL activate the
first visible tab and update the route hash. A route hash naming a hidden tab
SHALL fall back to the first visible tab without an error.

#### Scenario: Deep link to a hidden tab

- **GIVEN** a route hash `#participants` and a hidden Participants tab
- **WHEN** the page renders
- **THEN** the first visible tab is active and no error is logged

@e2e include Navigate to a case detail with `#participants` while the tab is hidden; assert the first tab is active.

### Requirement: A laid-out card alone in its row fills it

In a gridded tab stack, a widget whose width comes from `layout` and that is alone in its row SHALL span the whole
row. Widgets sharing a row SHALL keep their `layout` widths; a `columns` share SHALL be left as it is.

#### Scenario: DqZaakLocatie

- **GIVEN** a case whose type hides the Priority card
- **THEN** the Locations card spans the whole Overview row

#### Scenario: DqZaak

- **GIVEN** a case that shows both Priority and Locations
- **THEN** they share the row at half width each

### Requirement: A widget in a tab stack follows the page controls

On a dashboard page, a widget in a tab's stack (`widgetIds`) whose
`visibleWhen` is a workspace condition (`{ workspace, op?, value? }`) on the
widget, its content or its props SHALL draw only while that condition holds
against the page workspace, and SHALL follow a change of the workspace value
without a reload. Without a page workspace, every widget of the stack SHALL
draw. The tab's count SHALL keep reading the first widget of the stack that
has a list.

#### Scenario: Chips switch the list in a tab

- **GIVEN** a tab with the stack chips, an "all" list shown for `round in ["all"]` and a "paused" list shown for `round = paused`
- **WHEN** the chips write `round = paused`
- **THEN** the tab shows the chips and the paused list, and not the "all" list

#### Scenario: The same stack off a dashboard

- **GIVEN** the same stack on a detail page, which has no workspace
- **WHEN** the tab opens
- **THEN** every widget of the stack draws
