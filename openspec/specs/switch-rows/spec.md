# switch-rows

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [abstract-switch-rows](../../changes/archive/2026-12-05-abstract-switch-rows/)

## Purpose

A card of labelled switches bound to boolean fields of the current object, from configuration.

## Requirements

### Requirement: Switch rows draw one switch per configured boolean field

The `switch-rows` widget SHALL draw one row per `content.rows` entry with a switch, a label and an optional hint, the
switch on when `objectData[key]` is true (when false for a row with `invert`).

#### Scenario: Verkeer meten

- **GIVEN** a row `trafficEnabled` with a hint and the field true
- **WHEN** the widget renders
- **THEN** the switch is on and the hint shows under the label

### Requirement: A toggle saves that one field

A toggle SHALL PATCH only that row's field (the opposite value for `invert`), SHALL disable that switch while the
request runs, and SHALL return the switch to its last saved state and show the server's message when the PATCH is
refused. `readOnly` SHALL disable every switch.

#### Scenario: A refused toggle

- **WHEN** the server refuses the PATCH
- **THEN** the switch is back as stored and the server's words show

### Requirement: A switch can read and write a value map

A switch in `switch-rows` (a row's `values`, else the widget's) or a `settings-form` `switch` field with
`values: { on, off }` SHALL show on when the stored value equals `on` (compared as text) and SHALL write `on` or `off`.
`invert` SHALL still flip what is shown. Without `values` a switch SHALL read only `true` as on and write a boolean.

#### Scenario: An app config flag

- **GIVEN** a row `{ key: "publicVoting", values: { on: "1", off: "0" } }` and a stored `"1"`
- **WHEN** the person turns the switch off
- **THEN** the switch showed on, and the widget writes `"0"`
