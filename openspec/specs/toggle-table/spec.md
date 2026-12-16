# toggle-table

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [abstract-toggle-table](../../changes/archive/2026-12-05-abstract-toggle-table/)

## Purpose

Rows from a configured list or a source, each with a switch bound to the current object, from configuration.

## Requirements

### Requirement: A toggle table draws rows from a list or a source

The `toggle-table` widget SHALL draw `content.rows` followed by the rows read from `content.source`, each with a title,
an optional hint, the configured extra columns and a switch. The switch SHALL be on when the row's own field
(`bind.mode: flag`) is true, or when the row's key is in `objectData[bind.field]` (`bind.mode: list`), the opposite
with `bind.invert`. An empty table SHALL show `emptyText`.

#### Scenario: Zaaktypen die inwoners zien

- **GIVEN** a source of case types, a list field of hidden case types holding "c3", and `invert`
- **WHEN** the widget renders
- **THEN** "c3" is off and every other case type is on

### Requirement: A toggle saves one field

A toggle SHALL PATCH only one field: the row's own field with the new boolean (flag mode), or the list field with the
row's key added or removed (list mode). A refused PATCH SHALL show the server's message and leave the switch as stored.
`readOnly` SHALL disable every switch.

#### Scenario: Hiding a case type

- **WHEN** the person switches "c1" off
- **THEN** the PATCH carries the hidden list with "c1" added

### Requirement: A toggle table can switch objects or a config map

With `bind.mode: "each"` the toggle-table widget SHALL draw one row per object read by `source`, with the switch on when that object's `bind.field` is true, and a toggle SHALL PATCH only that object's `bind.field` at `bind.register`/`bind.schema` (else the surface's), without needing a current object. With `bind.mode: "map"` the switch of a row SHALL be the boolean under the row's key in a map read from `bind.url` (at `bind.path`) or held in the current object's `bind.field`, and a toggle SHALL write that one key: through `save` for an endpoint map, by the field's dot-path on the current object otherwise. An endpoint map without `save` SHALL refuse the toggle and say so. `bind.invert` SHALL turn a false value into an on switch. A refused write SHALL draw the stored value again and show the server's words. `CnSettingsPage` SHALL resolve the `toggle-table` widget type as a built-in.

#### Scenario: Verplichte velden

- **GIVEN** FieldRequirement objects "Kostenplaats op elke inkoopfactuurregel" (active) and "Project op declaraties" (not active)
- **WHEN** the card renders with `bind: { mode: "each", field: "active" }`
- **THEN** the first switch is on and the second off
- **WHEN** the administrator turns on "Project op declaraties"
- **THEN** one PATCH `{ "active": true }` goes to that FieldRequirement object

#### Scenario: A config map behind an app endpoint

- **GIVEN** `bind: { mode: "map", url: "/apps/shillinq/api/settings", path: "required" }` and a `save` endpoint
- **WHEN** the administrator turns on "Project"
- **THEN** the save endpoint receives `{ "required": { "project": true } }`
