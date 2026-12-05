# nav-late-count-renders Delta: nav-late-count-renders

**Status**: in-progress
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [nav-late-count-renders](../../)

## Purpose

A menu count shows as soon as it is known, however late it arrives and
whatever kind of link the entry is.

## ADDED Requirements

### Requirement: A count that arrives after the first render shows

CnAppNav SHALL draw the count of a menu entry (main list, child, footer or
settings foldout) when the count becomes known after the navigation's first
render, for an entry that links by route as well as one that links by `href`
(a route with a query). To do so it SHALL remount that entry once, when its
count first appears; an entry whose count is unchanged SHALL keep its
instance, and an entry without a count SHALL render as before.

#### Scenario: A team count lands after the team read

- **GIVEN** a Queue entry with a saved-view query and an `@myTeam` count
- **AND** the navigation has rendered without that count
- **WHEN** the count 40 lands in the provided count map
- **THEN** the entry draws the badge 40

#### Scenario: Other entries keep their instance

- **GIVEN** the navigation has rendered
- **WHEN** one entry's count first appears
- **THEN** only that entry remounts
- **AND** a later change of that count updates the badge without a remount
