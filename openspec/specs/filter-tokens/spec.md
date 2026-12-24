# filter-tokens Specification

## Purpose
The date tokens a widget's filter may use in configuration (such as @monthStart and the week tokens), and the moment each one resolves to.

## Requirements

### Requirement: A filter can say "this week"

`resolveFilterTokens` SHALL resolve `@weekStart` to the Monday of the current ISO week and `@nextWeekStart` to the
Monday after it, both as local `YYYY-MM-DD`. Both SHALL be members of the filter context in the sentinel vocabulary
and the manifest schema.

#### Scenario: A Sunday belongs to the week that began the Monday before

- **WHEN** today is Sunday 20 December 2026
- **THEN** `@weekStart` is `2026-12-14` and `@nextWeekStart` is `2026-12-21`

#### Scenario: A Monday starts its own week

- **WHEN** today is Monday 21 December 2026
- **THEN** `@weekStart` is `2026-12-21` and `@nextWeekStart` is `2026-12-28`
