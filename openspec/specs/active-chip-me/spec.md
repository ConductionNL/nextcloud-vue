# active-chip-me

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [active-chip-me](../../changes/archive/2026-12-05-active-chip-me/)

## Purpose

Requirements first introduced by the `active-chip-me` change.

## Requirements

### Requirement: The reader is me on a user filter

The Active line SHALL name the signed-in user "me" on a filter over a `nextcloud-user` property, unless the page's
`filterLabels` names that value.

#### Scenario: Termijn deze week
- GIVEN Pieter applies a view with assignee @me
- THEN the chip reads "Behandelaar: ik"
