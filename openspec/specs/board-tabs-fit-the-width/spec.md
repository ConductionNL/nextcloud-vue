# board-tabs-fit-the-width

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [board-tabs-fit-the-width](../../changes/archive/2026-12-05-board-tabs-fit-the-width/)

## Purpose

A board-look tab strip never wraps onto a second row: what does not fit is hidden under a last "More" tab (board Tabs,
design-system#1344).

## Requirements


### Requirement: Board tabs that do not fit go under More on the last tab

In the board look a `line` CnTabs strip with `fitWidth` (the default) SHALL draw its tabs on one row, measured on mount
and on resize, and SHALL NOT wrap, scroll or clip. When the tabs do not fit, the strip SHALL keep the tabs that fit, in
order, and SHALL draw a last tab, "More", as a `role="tab"` inside the tablist with `aria-haspopup="menu"` and a chevron
after its label. Its menu SHALL list the hidden sections in order, label first and count at the right; ArrowDown, Enter
or Space on "More" and a click on its chevron SHALL open it, and Escape SHALL close it with focus on the last tab.
Picking a section SHALL open it and give the last tab that section's label and count; the menu SHALL then list the other
hidden sections, and the visible tabs SHALL NOT move. When another tab opens, the last tab SHALL keep the section's
name, closed, and clicking it SHALL open that section again. With every tab fitting there SHALL be no last tab. With
`fitWidth: false`, or outside the board look, the behaviour SHALL be unchanged.

#### Scenario: Nine organisation tabs on a narrow page

- **GIVEN** an organisation page in the board look with nine tabs and room for six
- **THEN** the strip reads Overzicht, Vestigingen, Functionarissen, UBO's, Zaken, Contactmomenten, Meer
- **AND** the menu under Meer lists Contactpersonen, Bestanden, Historie with their counts

#### Scenario: Picking Contactpersonen, then going back to Overzicht

- **WHEN** the user picks Contactpersonen under Meer
- **THEN** Contactpersonen opens and the last tab reads Contactpersonen with its count and chevron
- **AND** the six tabs before it have not moved
- **WHEN** the user then opens Overzicht
- **THEN** the last tab still reads Contactpersonen, closed
