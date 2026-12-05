# Tasks: screens-table-rows-parity

## Implementation Tasks

### Task 1: A row title can be plain text
- **spec_ref**: `openspec/changes/screens-table-rows-parity/specs/index-list-board-look/spec.md#requirement-a-row-title-can-be-plain-text`
- **files**: `src/components/CnDataTable/CnDataTable.vue`, `src/components/CnIndexPage/CnIndexPage.vue`, `src/css/look-board-index.css`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: `rowTitle` prop on CnDataTable and CnIndexPage, `config.rowTitle` in the manifest schema (2.77.0), the plain title CSS
- [x] Test: container class per look and value, prop validator, CSS values (`tests/components/CnDataTableRowTitle.spec.js`, `tests/css/lookBoardTableRows.spec.js`)
- [x] Browser check against PqTickets (live NC34 + PG16, nextcloud-vue 2.312.0-dev.22, 5 Dec 2026): the container carries `cn-table-container--title-plain`; "[Demo] Parkeervergunning aanvragen" is 15px weight 700 without an underline, "PQ-2026-0001" 13px in the muted colour under it (pipelinq#4665 added the `{reference}` line); the row link opens the ticket. The board draws the number in the primary colour; spec and live draw it muted.

### Task 2: The title link underlines the title only
- **spec_ref**: `openspec/changes/screens-table-rows-parity/specs/index-list-board-look/spec.md#requirement-the-title-link-underlines-the-title-only`
- **files**: `src/css/look-board-index.css`
- [x] Implement: the secondary lines as inline blocks
- [x] Test: CSS values (`tests/css/lookBoardTableRows.spec.js`)
- [x] Browser check against DqZaken (live NC34 + PG16, nextcloud-vue 2.312.0-dev.22, 5 Dec 2026): each case title is underlined and its number line ("2026-4833") is not, read in a screenshot of the case list.

### Task 3: The row menu keeps its board border under any theme
- **spec_ref**: `openspec/changes/screens-table-rows-parity/specs/index-list-board-look/spec.md#requirement-the-row-menu-keeps-its-board-border-under-any-theme`
- **files**: `src/css/look-board-index.css`
- [x] Implement: `!important` board values on the row menu button
- [x] Test: CSS values (`tests/css/lookBoardTableRows.spec.js`)
- [x] Browser check under the nldesign theme (live NC34 + PG16, nextcloud-vue 2.312.0-dev.22, 5 Dec 2026): thematiq with token set rijkshuisstijl (primary #154273) and amsterdam (#004699) on dossiq Cases: every row menu button is 34px by 34px with a 1px solid grey border (rgb 105/118) and three dots.

### Task 4: Documentation
- **files**: `docs/components/cn-data-table.md`, `docs/components/cn-index-page.md`
- [x] JSDoc on `rowTitle`; the key in the component docs
