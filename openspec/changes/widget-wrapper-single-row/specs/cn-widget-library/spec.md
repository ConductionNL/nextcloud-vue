## ADDED Requirements

### Requirement: A widget card can lay out as one row
CnWidgetWrapper MUST, when `singleRow` is true, lay out the header's left group, the body and the header's actions as
items of one row (actions at the end), and MUST keep the stacked header-over-body layout when it is false or unset.

#### Scenario: Team strip in one row
- GIVEN a widget with title "Team registratie Utrecht", a header link and `singleRow: true`
- WHEN it renders
- THEN the card carries the single-row modifier and the title, the body and the link sit in one row, the link last

#### Scenario: Default
- GIVEN a widget without `singleRow`
- THEN the card carries no single-row modifier and its header sits above its body, as before
