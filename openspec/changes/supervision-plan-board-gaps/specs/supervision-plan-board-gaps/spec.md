# supervision-plan-board-gaps Delta: supervision-plan-board-gaps

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [supervision-plan-board-gaps](../../)

## Purpose

The library pieces board DqSupervisionPlan needs: a year filter that reaches next year's plan, a settings link at the
end of the description line and a category row with its bar in the middle.

## ADDED Requirements

### Requirement: A year page filter can offer the coming years

A page filter with `type: "year"` SHALL take `ahead` (a whole number, default 0). It SHALL offer the `ahead` coming
years above the current year and the `count - 1` years before it, newest first, and SHALL start on the current year
when no `default` is given. Without `ahead` the options SHALL be as before.

#### Scenario: Board DqSupervisionPlan in December

- **GIVEN** today is 5 December 2026 and a page filter `{ key: "year", type: "year", count: 3, ahead: 1 }`
- **THEN** it offers 2027, 2026, 2025 and 2024
- **AND** `@workspace.year` starts as 2026

### Requirement: A header action can end the description line as a link

A dashboard header action with `placement: "description"` SHALL be drawn at the end of the header's description line,
after a middle dot, styled as a link, and SHALL NOT be drawn among the header buttons. Its `href`, tokens and
`visibleWhen` SHALL work as for any header action. Off the header actions' viewport it SHALL be an Actions menu item
like the others. A page without such an action SHALL keep its description as before.

#### Scenario: Board DqSupervisionPlan

- **GIVEN** header actions Downloaden and `{ id: "settings", label: "Categorieën en capaciteit instellen", href, placement: "description" }`
- **THEN** Downloaden is a header button
- **AND** the description line ends with "· Categorieën en capaciteit instellen" as a link to `href`

### Requirement: A record list row can draw its bar between its title and its figure

CnRecordListWidget's `bar` SHALL take `placement: "middle"`. In the `rows` presentation each row SHALL then draw its
bar, 14px high, between its title and its trailing figure, with the meta line under the bar instead of under the title.
Without `placement` the bar SHALL stay under the row.

#### Scenario: Board DqSupervisionPlan "Gepland en afgerond per categorie"

- **GIVEN** `bar: { valueField: "completed", maxField: "planned", placement: "middle" }` and Horeca with 15 of 40
- **THEN** the row reads "Horeca", a bar filled 37.5% over "3 geannuleerd · 22 nog te doen", then "15 van 40 · 38%"
