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

### Requirement: An nc-widget lists the items of a widget only the v1 items API serves

When the v2 widget-items response has no entry for the configured widget, `CnNcWidgetWidget` MUST ask the v1 widget-items endpoint for the same widget and limit, and MUST render the v1 entry's items. It MUST show the "can only be shown on the Nextcloud dashboard" state only when neither version has an entry for the widget.

#### Scenario: v1-only widget
- GIVEN an nc-widget placement for `recommendations` (itemApiVersions [1])
- WHEN v2 answers with no entry and v1 answers with a list of files
- THEN the card lists those files and does not say it can only be shown on the Nextcloud dashboard

#### Scenario: v2 widget
- GIVEN an nc-widget placement whose widget v2 serves
- WHEN v2 answers with an entry
- THEN the card renders it and makes no v1 request

#### Scenario: widget neither version serves
- GIVEN an nc-widget placement for a widget with no items API
- WHEN v2 has no entry and v1 has none or fails
- THEN the card says it can only be shown on the Nextcloud dashboard
