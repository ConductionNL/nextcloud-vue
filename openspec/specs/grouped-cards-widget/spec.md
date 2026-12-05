# grouped-cards-widget Specification

## Purpose

A grouped-cards card can offer what to do with all its groups.

## Requirements

### Requirement: A grouped-cards widget can carry a row of actions above its groups

With `content.actions` CnGroupedCardsWidget SHALL draw those actions in one row before its groups, and SHALL draw the row
while it has no groups. Without `actions` it SHALL draw no row.

#### Scenario: DqZaaktype

- **GIVEN** the phases card with actions "View as flow" and "Add a task"
- **THEN** both buttons stand under the card's subtitle, above the phases

### Requirement: A widget draws groups of cards from an endpoint

The `grouped-cards` widget SHALL read groups at `groupsPath` of its endpoint
payload and the cards of each group at `itemsKey`, draw each group as a section
named by its `groupTitle` heading with an optional `groupCount` pill, each card
with `itemTitle` and a meta line of `itemMeta` parts (an empty part left out),
and close with the dashed `extraGroup` box when its list has entries. A
language-map value SHALL read in the user's language and a list of plain values
joined with ", ".

#### Scenario: A case type's phases and tasks

- **GIVEN** an endpoint answering two phases, the first with two tasks, and two always-available acts
- **WHEN** the widget renders with `groupTitle: "Phase {order}: {name}"` and `groupCount`
- **THEN** it draws "Phase 1: …" with "2 tasks" and both task cards, "Phase 2: …" with its empty text, and the always box listing both acts on one line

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
