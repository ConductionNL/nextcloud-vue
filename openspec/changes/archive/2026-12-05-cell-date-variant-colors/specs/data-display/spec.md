## ADDED Requirements

### Requirement: A date cell's variant colour can be set from a surrounding element

A date cell that matched a `variantWhen` rule SHALL take its colour from `--cn-cell-date-<variant>-color`
(`success`, `warning`, `error`) when set, and from the Nextcloud text colour of that variant otherwise.

#### Scenario: Not set
- **GIVEN** a date cell whose rule resolved to `warning` and no `--cn-cell-date-warning-color` on any ancestor
- **THEN** it is drawn in `var(--color-text-warning)`, as before

#### Scenario: Set on the widget
- **GIVEN** a widget whose `styleConfig.cssVars` sets `--cn-cell-date-warning-color: #f56600`
- **THEN** its warning date cells, and their marker dots, are drawn in #f56600
