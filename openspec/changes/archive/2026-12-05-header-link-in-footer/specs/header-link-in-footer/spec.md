# header-link-in-footer Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [header-link-in-footer](../../)

## Purpose

A list card's way to its app sits where the boards draw it.

## ADDED Requirements

### Requirement: A header link can sit in the card footer

With `headerLink.placement: "footer"` CnWidgetWrapper SHALL draw the header link after the content, at the foot of the
card, start-aligned under a rule, and SHALL NOT draw it among the header actions. A folded card SHALL NOT draw it.
Without the key the link SHALL stay among the actions.

#### Scenario: LpVandaag

- **GIVEN** the agenda card with `headerLink: { label: "Open calendar", href: "/apps/calendar/", placement: "footer" }`
- **THEN** "Agenda openen" stands at the foot of the card under a rule and the header has no actions
