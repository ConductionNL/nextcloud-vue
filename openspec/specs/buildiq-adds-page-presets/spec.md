# buildiq-adds-page-presets Specification

## Purpose

TBD - created by archiving change buildiq-adds-page-presets. Update Purpose after archive.

## Requirements

### Requirement: The buildiq add-widget dialog offers the page's ready-made widgets (REQ-BAPP-001)

When an administrator adds a widget to a dashboard page through the buildiq
button, the dialog SHALL offer every ready-made widget the page declares in
`config.userWidgets[]` (an entry with an `id` and a `kind`), by its label, above
the widget type picker. Picking one SHALL add that widget as the page declares
it: its type, its content, its title and its icon, without asking for a register,
a schema or a filter. Adding the same one twice SHALL give two widgets that share
no content object. A page that declares none SHALL show no ready-made list, and a
page that is not a dashboard SHALL be offered none.

#### Scenario: An administrator adds a list the app configured

- **GIVEN** a dashboard page declaring a ready-made widget "Cases you follow"
- **WHEN** the administrator opens "Add widget" under the buildiq button
- **THEN** the dialog SHALL offer "Cases you follow"
- **AND** picking it SHALL add an object-list widget titled "Cases you follow" with the page's register, schema and filter

@e2e exclude Asserted at the component edges in tests/dialogs/CnAddWidgetModalPresets.spec.js and tests/components/CnBuildiqEditButtonPresets.spec.js; the buildiq edit mode needs an administrator session with buildiq, which the consuming apps' e2e suites drive.

#### Scenario: A page without ready-made widgets

- **GIVEN** a dashboard page with no `config.userWidgets`
- **WHEN** the administrator opens "Add widget"
- **THEN** the dialog SHALL show only the widget type picker

@e2e exclude Same component test.
