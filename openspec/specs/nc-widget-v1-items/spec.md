# nc-widget-v1-items Specification

## Purpose

TBD - created by archiving change nc-widget-declared-item-api. Update Purpose after archive.

## Requirements

### Requirement: A Nextcloud widget is asked only on the items API it declares

When the widget's metadata on `OCA.Dashboard` carries `itemApiVersions`,
`CnNcWidgetWidget` SHALL ask only the items API the widget serves: v2 when it
declares v2, else v1 when it declares v1, and no items request when it declares
none. Without `itemApiVersions` it SHALL ask v2 first and v1 for a widget v2
has no entry for.

#### Scenario: A widget that serves only v1

- **GIVEN** the Recommendations widget with `itemApiVersions: [1]` on `OCA.Dashboard.widgets`
- **WHEN** a board shows it as a list
- **THEN** one request goes to `/apps/dashboard/api/v1/widget-items` and none to v2, and its items are listed

#### Scenario: A widget that serves no items API

- **GIVEN** a widget with `itemApiVersions: []`
- **WHEN** a board shows it as a list
- **THEN** no widget-items request is sent, the widget says it can only be shown on the Nextcloud dashboard, and it mounts natively when its callback is on the page
