# Tasks: board-tabs-fit-the-width

### Task 1: Board tabs that do not fit go under More on the last tab
- **spec_ref**: `openspec/changes/board-tabs-fit-the-width/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab`
- **files**: `src/components/CnTabs/CnTabs.vue`, `src/css/look-board-detail.css`
- [x] Implement: `fitWidth` prop, measured layout, last "More" tab inside the tablist, its menu, the carried section
- [x] Test: `tests/components/CnTabsFitWidth.spec.js`
- [x] Browser: `e2e/tabs-board-fit-width.e2e.js` (nine organisation tabs at 820px and 1400px, Chromium)
- [ ] Live: pipelinq organisation page through @dev
