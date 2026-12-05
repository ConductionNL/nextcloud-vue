# Tasks: filter-token-chip-words

- [x] 1. `src/utils/filterTokenWords.js` (`filterTokenWords`, `isFilterToken`); `CnIndexPage.activeFilterValueLabel` uses them before the user and group lookups.
- [x] 2. `tests/components/CnIndexPageActiveChipToken.spec.js`: words, no lookups, unknown token kept, a real group id still looked up, a page label still wins.
