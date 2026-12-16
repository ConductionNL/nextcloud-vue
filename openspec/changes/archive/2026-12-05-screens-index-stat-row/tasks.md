# Tasks: screens-index-stat-row

## Implementation Tasks

### Task 1: The widget host
- **spec_ref**: `openspec/changes/screens-index-stat-row/specs/index-page/spec.md#requirement-an-index-page-can-draw-a-stat-row-above-the-list`
- **files**: `src/components/CnIndexPage/CnIndexPageWidgets.vue`
- [x] Implement: three-layer type resolution, wrapper per variant, skip with warning
- [x] Test: catalog resolution, skipped entries

### Task 2: The stat row
- **spec_ref**: `openspec/changes/screens-index-stat-row/specs/index-page/spec.md#requirement-an-index-page-can-draw-a-stat-row-above-the-list`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: `statRow` prop, row above the toolbar
- [x] Test: order, auto grid, above the toolbar, no titles or menus; absent without the key

### Task 3: The side panel
- **spec_ref**: `openspec/changes/screens-index-stat-row/specs/index-page/spec.md#requirement-an-index-page-can-draw-a-side-panel-beside-the-list`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `src/css/index-page.css`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: `sidePanel` prop, the aside, the grid areas
- [x] Test: aside, translated titles, header link, layout class
- [x] Browser: DqTeamwachtrij and PqContracten on :8080 at 1440px and 900px (live NC34 + PG16, nextcloud-vue 2.312.0-dev.22, 5 Dec 2026). Dossiq Cases, saved view team-queue (DqTeamwachtrij): at 1440px the stat row (3 tiles) sits above the toolbar, the side panel is 300px at x 1104, 20px right of the toolbar, with Team vandaag and Werkvoorraad per zaaktype 20px apart; at 900px the panel moves above the list. pipelinq has no Contracts index page, so the pipelinq half ran on Queue (board PqQueue, the same stat row plus side panel): stat row above the toolbar, side panel 300px with Team vandaag and Afspraken, 900px above the list. No page errors. Card gap measured 20px on both under the board look, as boards PqQueue and DqTeamQueue draw it and specs/board-index-side-panel-cards sets; the requirement now names both values (16px in the Nextcloud look).

### Task 4: Documentation
- **files**: `docs/components/cn-index-page.md`
- [x] Document `statRow` and `sidePanel`
