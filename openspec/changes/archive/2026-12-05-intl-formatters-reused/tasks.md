# Tasks: intl-formatters-reused

### Task 1: A date, number or list formatter is built once per locale and options
- **spec_ref**: `openspec/changes/intl-formatters-reused/specs/data-display/spec.md#requirement-a-date-number-or-list-formatter-is-built-once-per-locale-and-options`
- **files**: `src/utils/intlCache.js`, `src/utils/boardDate.js`, `src/utils/dueText.js`, `src/utils/filterRangeLabel.js`, `src/utils/dateDisplay.js`, `src/utils/builtInFormatters.js`, `src/components/CnCellRenderer/CnCellRenderer.vue`
- [x] Implement: `dateTimeFormat` / `relativeTimeFormat` / `listFormat`; the date utilities and the cell renderer use them
- [x] Test: `tests/utils/intlCache.spec.js` (one formatter per key, same output, unknown locale throws, twenty board-date cells build one formatter)
- [x] Measure: formatter constructions per warm load on dossiq Cases and Tasks, before/after in the PR
