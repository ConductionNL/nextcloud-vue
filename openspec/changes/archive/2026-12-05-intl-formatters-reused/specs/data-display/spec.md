# data-display Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [intl-formatters-reused](../../)

## ADDED Requirements

### Requirement: A date, number or list formatter is built once per locale and options

The library SHALL build an `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat` or `Intl.ListFormat` once per locale and
options in a page and reuse it for every value it formats with them. The text SHALL be the same as with a formatter
built for that value. A locale the runtime does not know SHALL fail as building the formatter fails.

#### Scenario: a list with twenty date cells

- GIVEN a list page whose twenty rows each show a date in the board's short form
- WHEN the page renders
- THEN one `Intl.DateTimeFormat` is built for those cells
- AND each cell reads as before
