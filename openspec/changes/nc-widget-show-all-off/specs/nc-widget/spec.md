# nc-widget Delta: nc-widget-show-all-off

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [nc-widget-show-all-off](../../)

## Purpose

A card whose header already links to the rest shows a limited widget without a second link.

## ADDED Requirements

### Requirement: A limited Nextcloud widget can leave out its show-all link

An `nc-widget` with `content.limit` and `content.showAll: false` SHALL draw at most `limit` items and SHALL NOT draw
the "Show all" link. Any other value of `showAll`, or none, SHALL keep the link as before.

#### Scenario: Recent files under a card header link

- **GIVEN** the recommendations widget with `limit: 3`, `showAll: false` and seven items, the widget naming its page
- **WHEN** it renders
- **THEN** three items show and there is no "Show all" link

#### Scenario: Default unchanged

- **GIVEN** the same widget without `showAll`
- **WHEN** it renders
- **THEN** three items show and "Show all" links to the widget's page
