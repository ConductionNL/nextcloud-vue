# detail-page Specification (delta)

## ADDED Requirements

### Requirement: A detail card can fold to its header

A detail-page widget drawn as a card (the body grid or the side column) whose definition says `collapsible: true` SHALL
draw the card's fold button, which folds the card to its header and opens it again. A definition that also says
`collapsed: true` SHALL be drawn folded until the user opens it. A widget drawn bare (a tab panel) SHALL ignore both
keys, and a widget without `collapsible` SHALL be drawn as before.

#### Scenario: A side card served folded
- **GIVEN** a case page whose side column holds the task list with `collapsible: true` and `collapsed: true`
- **WHEN** the handler opens the case
- **THEN** only the task list's header shows, with a button "Expand Tasks"
- **AND** clicking it shows the task list

#### Scenario: A card without the key
- **GIVEN** a side card without `collapsible`
- **WHEN** the page is drawn
- **THEN** the card shows no fold button and its body is visible
