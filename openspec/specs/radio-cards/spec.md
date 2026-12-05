# radio-cards

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [abstract-radio-cards](../../changes/archive/2026-12-05-abstract-radio-cards/)

## Purpose

One choice out of a few cards, bound to an enum field of the current object, from configuration.

## Requirements

### Requirement: Radio cards draw one card per configured option

The `radio-cards` widget SHALL draw one card per `content.options` entry with a radio input, a title and an optional
description, in `content.columns` columns (1, 2 or 3, default 2), the card whose value equals `objectData[field]`
selected.

#### Scenario: Aanmelden

- **GIVEN** three options and the stored value "approval"
- **WHEN** the widget renders
- **THEN** three cards show, the second one selected and its radio checked

### Requirement: Choosing a card saves that one field

Choosing a card SHALL PATCH only `content.field` with the option's value, SHALL disable the inputs while the request
runs, and SHALL return to the last saved choice and show the server's message when the PATCH is refused. `readOnly`
SHALL disable every input.

#### Scenario: A refused choice

- **WHEN** the server refuses the PATCH
- **THEN** the stored card is selected again and the server's words show

### Requirement: Radio cards can draw as a compact list

The radio-cards widget SHALL take `content.variant`, `cards` (default) or `list`. With `list` each option SHALL draw as
one line with its radio and label, the description under the label, and no card around it, in one column. Choosing an
option SHALL save as it does for cards.

#### Scenario: Kind of organisation

- **GIVEN** a radio-cards widget with `variant: "list"` and the options Gemeente, Vereniging of VvE, Onderneming and Team, each with a description
- **WHEN** it renders
- **THEN** the options stand one under the other, each without a border, and the four take far less height than four cards
