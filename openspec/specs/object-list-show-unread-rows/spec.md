# object-list-show-unread-rows Specification

## Purpose

TBD - created by archiving change object-list-show-unread-rows. Update Purpose after archive.

## Requirements

### Requirement: A placement can turn off the unread marking

CnObjectListWidget SHALL pass `showUnread: false` to its tables when `content.showUnreadRows` is `false`, so an unread
record draws without the unread dot and without a bold row. When the option is unset or true the tables SHALL mark
unread rows as before.

#### Scenario: Option unset

- **GIVEN** an object-list placement without `showUnreadRows` and a row with `@self.unread: true`
- **THEN** the row shows the unread dot and reads bold, as before

#### Scenario: Option off

- **GIVEN** an object-list placement with `showUnreadRows: false` and a row with `@self.unread: true`
- **THEN** the row shows no unread dot and is not bold
