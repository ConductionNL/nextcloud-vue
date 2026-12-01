## ADDED Requirements

### Requirement: A mark cell draws a toned bar
CnCellRenderer with `widget: "mark"` MUST draw one decorative 4px bar, hidden from assistive technology, whose tone is
the variant of the first `widgetProps.variantWhen` rule the cell's date matches, else `widgetProps.variant`, else
`primary`.

#### Scenario: a deadline two days away under a warning rule
- GIVEN `widgetProps.variantWhen` `[{ op: "lt", value: 0, variant: "error" }, { op: "lte", value: 7, variant: "warning" }]`
- AND the cell's value is a date two days from today
- WHEN the cell renders
- THEN it draws the bar in the warning tone

#### Scenario: no date
- GIVEN the same rules and an empty value
- WHEN the cell renders
- THEN it draws the bar in `widgetProps.variant`, or `primary` without it

#### Scenario: no mark widget
- GIVEN any other widget or none
- THEN no bar is drawn
