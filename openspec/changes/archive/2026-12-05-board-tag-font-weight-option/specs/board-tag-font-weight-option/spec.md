# board-tag-font-weight-option Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [board-tag-font-weight-option](../../)

## Purpose

The weight of a board tag is configurable per surface, default unchanged.

## ADDED Requirements

### Requirement: A board tag's weight can be set per surface

In the board look a CnStatusBadge SHALL take its font weight from `--cn-board-tag-font-weight` when an ancestor sets
it, and SHALL draw at 600 when nothing sets it.

#### Scenario: nothing set

- **GIVEN** a CnStatusBadge in the board look and no `--cn-board-tag-font-weight` on any ancestor
- **THEN** it draws at weight 600, as before

#### Scenario: a widget sets 500

- **GIVEN** an object-list widget whose style sets `--cn-board-tag-font-weight: 500`
- **THEN** the badges inside that widget draw at weight 500
- **AND** badges outside that widget still draw at 600
