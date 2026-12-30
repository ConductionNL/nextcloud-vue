# Tasks: board-tabs-fit-the-width

### Task 1: Board tabs that do not fit go under More on the last tab
- **spec_ref**: `openspec/changes/board-tabs-fit-the-width/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab`
- **files**: `src/components/CnTabs/CnTabs.vue`, `src/css/look-board-detail.css`
- [x] Implement: `fitWidth` prop, measured layout, last "More" tab inside the tablist, its menu, the carried section
- [x] Test: `tests/components/CnTabsFitWidth.spec.js`
- [x] Browser: `e2e/tabs-board-fit-width.e2e.js` (nine organisation tabs at 820px and 1400px, Chromium)
- [x] Live: pipelinq organisation page through @dev — 5 Dec 2026, Nextcloud 34 + PostgreSQL 16.15, OpenRegister main aa547996, pipelinq development 21c57c0b (nextcloud-vue 2.312.0-dev.7), demo seed, in Dutch, on the organisation [Demo] Bakkerij De Gouden Korst (eight body tabs in a 639px strip beside the side column), at 820px and 1400px: one row, no sideways scroll; Overzicht, Zaken, Tickets 1, then the last tab Meer (`aria-haspopup="menu"`) whose menu lists Contactpersonen 2, Contactmomenten 2, Documenten, Klantkamer, Geschiedenis in order; picking Geschiedenis opens it on the last tab (selected, label Geschiedenis); opening Overzicht again keeps the last tab named Geschiedenis, closed; 0 page errors.
