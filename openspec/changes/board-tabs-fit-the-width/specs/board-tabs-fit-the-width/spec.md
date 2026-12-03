# board-tabs-fit-the-width Delta: board-tabs-fit-the-width

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [board-tabs-fit-the-width](../../)

## Purpose

A board-look tab strip never wraps onto a second row: what does not fit goes under "More…" on the last tab.

## ADDED Requirements

### Requirement: Board tabs that do not fit go under More on the last tab

In the board look a `line` CnTabs strip with `fitWidth` (the default) SHALL draw its tabs on one row. When they do not
fit the strip's width, the strip SHALL keep the tabs that fit, in order, and list the rest, in order, in a "More…" menu
drawn as the last folder tab, outside the tablist. Picking a tab in that menu SHALL open it and draw it as the last tab
of the strip under its own name, joined to the menu, and SHALL list the other tabs that do not fit in the menu. Opening a
tab in the strip SHALL return the strip to the tabs that fit followed by "More…". With `fitWidth: false`, or outside the
board look, the behaviour SHALL be unchanged.

#### Scenario: Nine organisation tabs on a narrow page

- **GIVEN** an organisation page in the board look with nine tabs and room for five
- **THEN** the strip reads Overview, Establishments, Officers, Beneficial owners, then "More…"
- **AND** "More…" lists Cases, Contact moments, Contact persons, Files, History

#### Scenario: Picking Contact persons

- **WHEN** the user picks Contact persons under "More…"
- **THEN** Contact persons opens and is the last tab of the strip, carrying the menu's chevron
- **AND** the menu lists the other tabs that do not fit
