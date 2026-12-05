# list-header-sum-token Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [list-header-sum-token](../../)

## Purpose

A list's header text can say the sum of a numeric field over its rows.

## ADDED Requirements

### Requirement: A list header can say the sum of a field

- The shared count grammar of the list header texts (`fillCountLabel`) SHALL fill `{sum:<field>}` with the sum of that
  field (a dotted path) over the loaded rows, after the host translate. A value that is not a finite number SHALL count
  as 0, and no rows SHALL give 0.
- `{total}` and `{count:<field>=<value>}` SHALL keep their meaning, and other placeholders SHALL stay as written.

#### Scenario: LqToday "Nakijken"

- **GIVEN** a record list of a teacher's assignments declaring `headerNote: "{sum:toMark} pieces in {total} assignments"`,
  translated "{sum:toMark} stukken in {total} opdrachten"
- **WHEN** it has loaded 2 assignments with `toMark` 19 and 12
- **THEN** the card header says "31 stukken in 2 opdrachten"
