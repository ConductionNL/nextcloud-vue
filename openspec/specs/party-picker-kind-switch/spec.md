# party-picker-kind-switch

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [party-picker-kind-switch](../../changes/archive/2026-12-05-party-picker-kind-switch/)

## Purpose

Requirements first introduced by the change party-picker-kind-switch.

## Requirements

### Requirement: A party picker can switch between kinds

CnPartyPicker SHALL take `kindSwitch` (`{ label }`). With it and more than one source, a CnSegmentedControl named by `label` SHALL show one segment per source, named by its `kind` (else its `label`) through the host translate, the first chosen, and only the chosen source SHALL be searched; switching SHALL clear the list and search the new source for the last term. The segments SHALL be buttons with `aria-pressed` at the compact size. The switch SHALL show only while no party is chosen and SHALL return when the field is cleared. CnFormDialog SHALL forward a party field's `kindSwitch`. Without `kindSwitch` every source SHALL be searched as before.

#### Scenario: Only the chosen kind is searched

- **GIVEN** a party picker with `kindSwitch` and two sources, persons and organisations
- **THEN** a segmented control shows a segment per source with the first pressed
- **AND** a search queries only the first source

#### Scenario: Switching searches the new kind

- **GIVEN** a typed term and the persons segment pressed
- **WHEN** the person presses the organisations segment
- **THEN** the list clears and the organisations source is searched for the same term

#### Scenario: Without kindSwitch every source is searched

- **GIVEN** a party picker without `kindSwitch`
- **THEN** no segmented control shows and every source is searched

### Requirement: A form keeps the whole choice

A CnFormDialog `party` field with `choiceKey` SHALL hold the picker's `select` payload in the form data under that key, and null when the field is cleared, so a host can store more than the id. Without `choiceKey` the form data SHALL hold only the id.

#### Scenario: A contact has no register row

- **WHEN** a person picks a contact in a party field with `choiceKey: "requesterChoice"`
- **THEN** the form data SHALL hold the contact's id under the field's key and the choice under `requesterChoice`
