# nc-widget-item-sort Specification

## Purpose

TBD - created by archiving change nc-widget-item-sort. Update Purpose after archive.

## Requirements

### Requirement: A Nextcloud widget can list its items newest first

With `content.itemSort: 'newest'`, CnNcWidgetWidget SHALL order its items by the moment of their numeric `sinceId`,
newest first, items without one last and ties in the order received, before applying `limit`. Without the option the
items SHALL keep the order the app sent.

#### Scenario: Oldest mail sent first
- **GIVEN** mail items sent the day before yesterday, yesterday and today, in that order
- **THEN** with `itemSort: 'newest'` today's mail is the first row

#### Scenario: Default order
- **GIVEN** no `itemSort`
- **THEN** the rows keep the received order
