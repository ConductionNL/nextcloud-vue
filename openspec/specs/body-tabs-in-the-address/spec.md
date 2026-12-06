# body-tabs-in-the-address Specification

## Purpose

On a detail page that declares `tabInAddress`, a `tabs` widget in the body keeps its open tab in the address (`_tab`), as the object sidebar already does.

## Requirements

### Requirement: A body tab strip keeps its tab in the address

On a detail page that declares `tabInAddress`, a `tabs` widget in the body SHALL open the tab the address's `_tab` names, SHALL write the tab the reader opens to `_tab` as a history step, and SHALL follow `_tab` when Back or forward changes it. A `_tab` naming none of its tabs SHALL be ignored. While a body strip keeps the tab in the address, the object sidebar SHALL NOT write `_tab`.

#### Scenario: The reader's tab is in the address
- **GIVEN** a case page declaring `tabInAddress` with its panels in a body tab strip
- **WHEN** the reader opens the Files tab
- **THEN** the address SHALL carry `_tab=<the Files tab id>`

#### Scenario: A link opens its tab
- **GIVEN** an address carrying `_tab=history`
- **WHEN** the case page opens
- **THEN** the History tab SHALL be open

@e2e exclude Asserted in tests/components/CnTabsWidgetTabInAddress.spec.js; live in dossiq tests/e2e/case-page-and-list-as-a-place.spec.ts after the raise.
