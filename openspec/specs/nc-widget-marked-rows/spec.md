# nc-widget-marked-rows Specification

## Purpose

TBD - created by archiving change nc-widget-marked-rows. Update Purpose after archive.

## Requirements

### Requirement: A Nextcloud widget can draw its items as marked rows

With `content.itemLayout: 'marked'`, CnNcWidgetWidget SHALL draw each item as a straight bar coloured by
`--cn-nc-widget-item-mark-color` (default the primary colour), the title and the subtitle as a grey meta line, and SHALL
NOT draw the item's icon or overlay. It SHALL take its items from the items API, not the native callback. Without the
option the rows SHALL stay as they are.

#### Scenario: Recent files without thumbnails

- **GIVEN** a `recommendations` widget with `itemLayout: 'marked'` and a native callback registered
- **THEN** the items come from the items API, each row has one bar and no `img`

#### Scenario: Default unchanged

- **GIVEN** no `itemLayout`
- **THEN** each row draws its icon and no bar
