# Design: filter-select-quick-filters-and-sort

- `filterSelectControlEntriesOf` (filterSelects.js) keeps field entries and entries of a known kind, in order; the
  referenced-option loader still reads only field entries (`filterSelectEntriesOf`), so a kind entry never fetches.
- Each control carries `id` (field, or `<kind>-<position>`) for its key and `data-testid`, `kind`, and
  `allLabel: null` for the kinds, which drops the All option.
- quickFilters: options `String(index)` over `tabStripEntries`, value `shownQuickFilterIndex`; a change calls
  `onQuickFilterChange`, so the tab strip and the select always agree.
- sort: options keep their `orderToSortKeys` keys; the value is `chosenSortSelectValue(options, currentSortKeys)`;
  a change calls `onSortEvent` with the keys.
- The control is the same bordered select as a field entry; theming stays on the existing variables.
