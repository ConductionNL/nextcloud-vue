# nc-widget-v1-items

## ADDED Requirements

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
