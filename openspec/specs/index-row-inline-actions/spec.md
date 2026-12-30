# index-row-inline-actions Specification

## Purpose

TBD - created by archiving change index-row-inline-actions. Update Purpose after archive.

## Requirements

### Requirement: A row can show its first actions as buttons

An index page MAY declare `rowInlineActions`, a number. Each row SHALL then show that many of its visible actions as
buttons beside its menu, the first as a tonal pill and an `iconOnly` action as its icon named by its label, and SHALL
leave the menu out when no action is left for it.

#### Scenario: Board PqWachtrij

- **WHEN** the queue declares `rowInlineActions: 2` with the actions Take it on and View (`iconOnly`)
- **THEN** each row shows "In behandeling nemen" as a pill and an eye named "Bekijken"
- **AND** no three-dot menu

### Requirement: The actions column holds its inline buttons

When a row's actions cell holds more than the table's stylesheet width for the actions column (inline buttons beside
or instead of the menu), CnDataTable SHALL widen the actions column to the widest row's actions plus the cell's
padding, so no button paints past the column or the card, also under a fixed table layout. A table whose rows hold
only the menu SHALL keep the stylesheet's width.

#### Scenario: Two inline buttons on a board index table

- **WHEN** a board index page declares `rowInlineActions: 2` and each row shows a pill and an icon button (~160px)
- **THEN** the actions header cell carries a width of the buttons plus the cell's padding
- **AND** the buttons sit inside the column and the card at 1280px

#### Scenario: Menu only

- **WHEN** every row shows only the three-dot menu
- **THEN** the actions header cell carries no inline width
