# Tasks: screens-currency-format

### Task 1: One money formatter for templates, formatters and cells
- **spec_ref**: `openspec/changes/screens-currency-format/specs/currency-format/spec.md#requirement-a-money-value-reads-in-its-currency`
- **files**: `src/utils/formatMetric.js`, `src/utils/fillTemplate.js`, `src/utils/builtInFormatters.js`, `src/components/CnCellRenderer/CnCellRenderer.vue`, `tests/utils/currencyFormat.spec.js`, `e2e/currency-format.e2e.js`
- [x] Implement
- [x] Test

### Task 2: A negative amount leads with a minus (board DqTenant, refund row)
- **spec_ref**: `openspec/changes/screens-currency-format/specs/currency-format/spec.md#requirement-a-money-value-reads-in-its-currency`
- **files**: `src/utils/formatMetric.js`, `tests/utils/currencyFormat.spec.js`
- [x] Implement: `formatMoney` formats the absolute amount and puts U+2212 ahead of it ("−€ 1,20" where Intl wrote "€ -1,20"); an amount that rounds to zero carries no sign
- [x] Test
