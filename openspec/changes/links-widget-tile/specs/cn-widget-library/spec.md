## ADDED Requirements

### Requirement: The links widget can draw tiles

CnLinksWidget with `content.linkLayout` `tile` SHALL draw each link as a card with its icon centred over its label. Any
other layout SHALL render as before.

#### Scenario: Tile with icon over label

- **GIVEN** a links widget with `linkLayout` `tile` and a link "Nieuwe zaak" with an icon
- **WHEN** it renders
- **THEN** the link is a tile card that shows the icon and, under it, the label "Nieuwe zaak"

#### Scenario: Default unchanged

- **GIVEN** a links widget without `linkLayout`
- **WHEN** it renders
- **THEN** the links render as `card`
