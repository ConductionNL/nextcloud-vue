# nc-widget-initials-icons Specification

## Purpose

How CnNcWidgetWidget draws an initials tile per item instead of the item icon, as the boards draw unread mail.

## Requirements

### Requirement: A Nextcloud widget can draw initials instead of item icons

With `content.itemIcon: 'initials'`, CnNcWidgetWidget SHALL draw, in each row's icon box, a tile with the initials of the
row's title (first letters of its first and last word, two letters of a one-word title) and SHALL NOT draw the item's icon
image. It SHALL take its items from the items API, not the native callback. Without the option the rows SHALL stay as they are.

#### Scenario: Unread mail with initials

- **GIVEN** a `mail-unread` widget with `itemIcon: 'initials'` and items "Marieke Jansen" and "Communicatie"
- **THEN** the rows show the tiles "MJ" and "CO" and no icon image

#### Scenario: Native callback registered

- **GIVEN** `itemIcon: 'initials'` and a native callback for the widget
- **THEN** the items come from the items API and each row has an initials tile

#### Scenario: Default unchanged

- **GIVEN** no `itemIcon`
- **THEN** each row draws its icon image and no initials tile
