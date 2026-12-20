# nc-widget-item-templates Specification

## Purpose

TBD - created by archiving change nc-widget-item-templates. Update Purpose after archive.

## Requirements

### Requirement: A Nextcloud widget can write its item lines from templates

With `content.itemTitle` and/or `content.itemMeta` (a template or a list of fallback templates), CnNcWidgetWidget SHALL
write each item's title line and grey line by filling the first template that fills from the item's fields, where
`{since}` is the moment of the item's numeric `sinceId` in Unix seconds. A title template that does not fill SHALL fall
back to the item's title; a meta template that does not fill SHALL leave the grey line out. The list SHALL come from the
items API. Without the options the rows SHALL stay as they are.

#### Scenario: Mail on one line with its time

- **GIVEN** a `mail-unread` item `{title: "Daphne Kroes", subtitle: "aanvulling ID-kopie", sinceId: "<today 08:52>"}`
- **AND** `itemTitle: ["{title}: {subtitle}", "{title}"]`, `itemMeta: "{since|relative:time-today}"`
- **THEN** the row title reads "Daphne Kroes: aanvulling ID-kopie" and the grey line reads "today, 08:52"

#### Scenario: Yesterday without a time

- **GIVEN** the same options and an item sent yesterday
- **THEN** the grey line reads "yesterday"

#### Scenario: Default unchanged

- **GIVEN** no `itemTitle` and no `itemMeta`
- **THEN** each row shows the item's title and subtitle as before
