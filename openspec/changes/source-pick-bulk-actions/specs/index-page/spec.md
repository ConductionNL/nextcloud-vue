# index-page Delta: source-pick-bulk-actions

## ADDED Requirements

### Requirement: Bulk actions on a source-picker page follow the reader's pick

An index page SHALL accept `bulkEdit: { fields: "schema" }` and then offer in "Change a field" the listed schema's properties that hold one plain value (string, number, integer, boolean or an enum of those) and are not read-only, hidden from the form, immutable, a relation or a per-row format, in the schema's form order. A fixed `bulkEdit.fields` list SHALL keep working as declared. A page with `config.sourcePicker: true` SHALL pass the picked register and schema into the props of every declared bulk dialog, under the entry's own props.

#### Scenario: Change a field offers the picked schema's settable fields
- **GIVEN** an index page with `config.sourcePicker: true` and `bulkEdit: { "fields": "schema" }`
- **WHEN** the reader picks a register and a schema and selects rows
- **THEN** "Change a field" offers the schema's settable properties, in the schema's order
- **AND** a fixed `bulkEdit.fields` array still works as before

#### Scenario: A declared bulk dialog gets the pick
- **GIVEN** a `bulkActions[]` entry with a `target` dialog on a page with `config.sourcePicker: true`
- **WHEN** the reader opens it on a selection
- **THEN** the dialog's props carry the picked `register` and `schema` next to `selectedIds` and `count`, and the entry's own props still win on a name clash
