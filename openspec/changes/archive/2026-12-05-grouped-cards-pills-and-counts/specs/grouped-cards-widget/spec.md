# grouped-cards-pills-and-counts Delta: grouped-cards-widget

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [grouped-cards-pills-and-counts](../../)

## ADDED Requirements

### Requirement: Groups and cards can carry a status pill

The grouped-cards widget SHALL take `content.groupPill` and `content.itemPill`, each a pill config in the record list's `pill` shape (`field`, `labels`, `colorMap`, `colorField`, `variant`, `variantWhen`, `hideValues`, or `cases`). It SHALL draw the group's pill beside the group title and the card's pill at the card's end. While `itemPill.overdueWhen` (a local condition) holds on a card, its pill SHALL read `itemPill.overdueLabel` in the error tone. `content.itemDate` SHALL be a template drawn before the card's pill. Without these keys nothing changes.

#### Scenario: Pills on the group and the card

- **GIVEN** `content.groupPill` and `content.itemPill` set
- **THEN** the group's pill shows beside its title and each card's pill at the card's end

#### Scenario: An overdue card says so

- **GIVEN** `itemPill.overdueWhen` holds on a card
- **THEN** that card's pill reads `itemPill.overdueLabel` in the error tone

#### Scenario: Without the keys nothing changes

- **GIVEN** none of `groupPill`, `itemPill` or `itemDate`
- **THEN** groups and cards draw as before

### Requirement: A grouped-cards card can say its counts under its title

`content.headerSubtitle` SHALL be reported to the host card as `header` `{ subtitle }` once the payload is read: a template with `{groups}` and `{items}` (the groups and cards drawn), or `{ parts, separator?, suffix? }` where each part is such a template or `{ count: "groups" | "items", one, other }` in the singular or plural, joined by `separator` (default ", "), with `suffix` after " · ". Without `headerSubtitle` the widget SHALL emit no `header`.

#### Scenario: The counts reach the card header

- **GIVEN** `content.headerSubtitle` "{groups} groups, {items} cards" and a payload with 2 groups and 5 cards
- **WHEN** the payload is read
- **THEN** the widget emits `header` with subtitle "2 groups, 5 cards"

#### Scenario: Without headerSubtitle no header event

- **GIVEN** no `content.headerSubtitle`
- **THEN** the widget emits no `header`
