# map-layer-toggles

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [map-layer-toggles](../../changes/archive/2026-12-05-map-layer-toggles/)

## Purpose

Requirements first introduced by the change map-layer-toggles.

## Requirements

### Requirement: A map can offer layers to switch on and off

CnMapWidget SHALL take `layerToggles` (also as `content.layerToggles`): `[{ id, label, layer, on? }]`, `layer` in the `layers` shape. It SHALL draw a fieldset named `content.layerTogglesTitle` (default "Map layers") with a checkbox per toggle, its label through the host translate, checked by `on` (default true). A toggle that is on SHALL be mounted with the declared layers; switching it SHALL add or remove that layer.

#### Scenario: The layers fieldset

- **GIVEN** `layerToggles` with one toggle `on: false` and one without `on`
- **THEN** a fieldset "Map layers" shows two checkboxes, the first unchecked and the second checked
- **AND** the first toggle's layer is not on the map

#### Scenario: Switching a toggle

- **WHEN** the person checks the first toggle
- **THEN** its layer is added to the map
