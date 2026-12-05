# dashboard-grid Delta: dashboard-cells-keep-their-height

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [dashboard-cells-keep-their-height](../../)

## Purpose

A dashboard does not move under the reader while it loads.

## ADDED Requirements

### Requirement: The cards are drawn at their places on load

CnDashboardGrid SHALL build its GridStack grid with the move animation off and SHALL turn the animation on only after the cards have been drawn at their places (two animation frames later). A card SHALL NOT be drawn at the grid's top-left corner and slide to its place on load. Moves after that (a drag, a resize, a card that grows) SHALL animate as before.

#### Scenario: dossiq Dashboard on load

- **GIVEN** a dashboard of eleven cards in a twelve-column grid
- **WHEN** the page loads
- **THEN** each card is first drawn at its own column and row
- **AND** no card slides in from the grid's top-left corner

### Requirement: A size-to-content cell starts at its remembered height

With `heightMemoryKey` set and the grid not in edit mode, CnDashboardGrid SHALL remember the height each size-to-content cell settled at (in the browser, under that key, with the row split and the viewport width in 100px steps) and SHALL start each such cell at its remembered height on the next mount, holding that height as the cell's minimum while the hold lasts. A remembered height SHALL be used only for the same row split and viewport width bucket; a grid reflowed to fewer columns than its own SHALL NOT be remembered. Storage that is blocked or full SHALL leave the grid as it was without the key. CnDashboardPage SHALL give each grid section a key of the reader's user id, the app id, the page id (or the address: path and hash) and the section, and no key while editing.

#### Scenario: a returning reader opens the dossiq Dashboard

- **GIVEN** the reader loaded the Dashboard before and its "My open work" card settled at 316 grid rows
- **WHEN** the reader opens the Dashboard again in the same browser
- **THEN** "My open work" is drawn 316 rows tall before its list has loaded
- **AND** the cards under it do not move down when the list arrives

#### Scenario: a first visit

- **GIVEN** nothing is remembered under the key
- **WHEN** the page loads
- **THEN** the size-to-content cells are sized to their content as before

### Requirement: A held height is released once the widgets have loaded

The held heights SHALL be released once no held cell's content has changed for 500ms and no loading indicator (`[aria-busy="true"]`, `.loading-icon`, `.icon-loading`, `.icon-loading-small`) shows inside a size-to-content cell, and at the latest 4s after the grid was built. On release each held cell SHALL get its own minimum back and be sized to its content, every measure before any write; a cell whose content is now shorter SHALL shrink once. A content change SHALL extend the hold while it lasts. Turning edit mode on SHALL drop the hold. The heights SHALL be remembered again a second after the last change once released.

#### Scenario: a case list that is shorter today

- **GIVEN** "Cases you follow" was remembered at 506 rows and holds two cases fewer today
- **WHEN** its list has loaded and the grid has been quiet for 500ms
- **THEN** the cell shrinks to its content once
- **AND** its new height is remembered for the next visit

### Requirement: A stat tile is as tall loading as loaded

A loading CnStatWidget SHALL show its spinner in a box of the number's line height, and SHALL hold the place of a stacked caption (when the tile has one) and of its note with an invisible line, so the tile does not grow when its number and caption arrive.

#### Scenario: dossiq's KPI row

- **GIVEN** five stacked stat tiles with captions read from one endpoint
- **WHEN** the endpoint answers
- **THEN** the tiles keep their height (within a few pixels)
- **AND** the grid under the KPI row does not move down
