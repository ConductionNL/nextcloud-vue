# form-dialog Specification

## Purpose

TBD - created by archiving change data-widget-options-from. Update Purpose after archive.

## Requirements

### Requirement: The data widget's inline picker reads an optionsFrom source

`CnObjectDataWidget` SHALL read a field's `optionsFrom` (the schema's
`x-options-from` or the widget's `overrides[key].optionsFrom`) once per field,
SHALL offer its options in the source's order in the inline select, and SHALL
display a stored value by the label the source gives it. When the source fails
or gives no options, the select SHALL offer the schema's `enum` and the value
SHALL display as before.

#### Scenario: The administrator's order is offered inline

- **GIVEN** a field `wooCategory` with enum `infocat001`, `infocat002`, `infocat003` and an override `optionsFrom` whose source answers `infocat003`, `infocat001`
- **WHEN** the data widget opens the field's inline picker
- **THEN** it offers `infocat003` before `infocat001`, by their source labels

#### Scenario: The stored code reads as its name

- **GIVEN** the object stores `infocat002` and the source labels it "Adviezen"
- **WHEN** the data widget renders the field
- **THEN** it shows "Adviezen", not `infocat002`

#### Scenario: A failing source keeps the enum

- **GIVEN** the source answers an error
- **WHEN** the data widget opens the field's inline picker
- **THEN** it offers the schema's enum values

### Requirement: A field offers only the values its controlling field allows

A form field whose property (or items) declares `x-openregister-dependent-values` SHALL offer only the values in the
row of the controlling field's current value, and all its values when the table has no row for that value. When the
controlling field changes, the form SHALL clear a held value that the new row does not allow.

#### Scenario: a closed-source module
- **GIVEN** `licence` with `controlledBy: licentietype` and `allowed: { "Closed source": [] }`
- **WHEN** the licence type is Closed source
- **THEN** the licence field offers no options and a licence picked before is cleared
