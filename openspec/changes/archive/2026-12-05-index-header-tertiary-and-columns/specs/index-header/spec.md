## ADDED Requirements

### Requirement: A header button can be a text button
`headerButtons[].variant` SHALL accept `tertiary` besides `primary` and `secondary`. Any other value
SHALL resolve to `secondary`, the default.

#### Scenario: tertiary is kept
- GIVEN headerButtons `[{ action: "export", variant: "tertiary" }]`
- WHEN the page resolves its header buttons
- THEN the Export button has variant `tertiary`

#### Scenario: an unknown variant stays secondary
- GIVEN headerButtons `[{ action: "export", variant: "ghost" }]`
- THEN the Export button has variant `secondary`

### Requirement: A header button can open the column chooser
`headerButtons[].action: "columns"` SHALL draw a labelled menu beside the title with one checkbox per
governed column; toggling one SHALL change the visible columns as the table-head column menu does. Its
label SHALL default to "Columns" and its icon to `ViewColumnOutline`. The button SHALL NOT be drawn when
the page has no governed columns.

#### Scenario: default label and icon
- GIVEN headerButtons `[{ action: "columns" }]` on a page with columns
- THEN a button labelled "Columns" with the ViewColumnOutline icon is drawn

#### Scenario: no columns, no button
- GIVEN headerButtons `[{ action: "columns" }]` on a page without columns
- THEN no columns button is drawn
