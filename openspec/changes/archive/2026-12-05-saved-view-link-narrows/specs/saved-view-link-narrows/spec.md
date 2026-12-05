# saved-view-link-narrows Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [saved-view-link-narrows](../../)

## Purpose

A deep link that names a saved view and a filter opens the view narrowed by that filter.

## ADDED Requirements

### Requirement: A link's own filters narrow the view it names

When the address names a saved view (`?savedView=<id>`), the record filters the same address carries SHALL be applied
on top of the view's filters, read as a deep link's filters are read without a view (`resolveQueryFilters`: reserved
`_` keys, `savedView` and `contentSearch` are not filters, `@` tokens resolve). On a key both carry, the address's value
SHALL win. The address SHALL keep naming the view. An address that names only the view SHALL apply the view as saved.

#### Scenario: The team queue narrowed to one case type

- **GIVEN** a saved view `default:team-queue` with the filter `assignedGroup: @myTeam`
- **WHEN** the reader opens `/cases?savedView=default:team-queue&caseType=X`
- **THEN** the list asks for `assignedGroup` (the reader's team) and `caseType=X`
- **AND** the address still names `savedView=default:team-queue`

#### Scenario: A menu entry opens the view as saved

- **GIVEN** the same view
- **WHEN** the reader opens `/cases?savedView=default:team-queue`
- **THEN** the list asks for the view's filters only
