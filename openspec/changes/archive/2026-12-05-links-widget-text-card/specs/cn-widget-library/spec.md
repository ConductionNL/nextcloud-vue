## ADDED Requirements

### Requirement: The links widget can draw plain text cards

CnLinksWidget with `content.linkLayout` `text-card` SHALL draw each link as a card without icon, with its label, its
description under the label when set, a pill with `link.badge` when set, and a chevron. Any other layout SHALL render as
before.

#### Scenario: Text card with badge

- **GIVEN** a links widget with `linkLayout` `text-card` and a link "UBO-opgave 2.3" with description "geldt vanaf 1
  december" and badge "nieuw"
- **WHEN** it renders
- **THEN** the card shows no icon, the label over the description, a "nieuw" pill and a chevron

#### Scenario: Default unchanged

- **GIVEN** a links widget without `linkLayout`
- **WHEN** it renders
- **THEN** the links render as `card`, without chevron
