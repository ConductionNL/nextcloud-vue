# Tasks: shared-widget-gallery

Each numbered group is one small PR on `development`, mergeable on its own, in this order. Nothing here is built until Ruben approves the spec and the board.

## 1. Registry gallery fields and the catalogue helper

### Task 1.1: Gallery fields on a registry entry
- **spec_ref**: `openspec/changes/shared-widget-gallery/specs/cn-widget-library/spec.md#requirement-a-registry-entry-may-describe-itself-for-the-gallery-req-swg-013`
- **files**: `src/components/CnWidgetGrid/dashboardWidgetRegistry.js`, `tests/components/CnWidgetGrid/dashboardWidgetRegistry.spec.js`
- [x] Accept and document `kind`, `description`, `synonyms`, `defaultSize`, `sampleContent`; refuse an invalid `defaultSize`
- [x] Jest: read back, refusal, an older entry without the fields

### Task 1.2: `widgetCatalogue()`
- **spec_ref**: `.../cn-widget-library/spec.md#requirement-widgetcatalogue-builds-picker-cards-from-the-registry-req-swg-012`
- **files**: `src/components/CnWidgetGrid/widgetCatalogue.js` (new), barrels, `docs/utils/widget-catalogue.md`, `l10n/en.json`, `l10n/nl.json`
- [x] Cards from form-bearing entries for a surface; `include`; `alsoFrom`; `host: 'public'` marks greyed and sorts last, never leaves out
- [x] Jest: public host, no form, authenticated host

### Task 1.3: Preview renders and sample content
- **spec_ref**: `.../cn-widget-library/spec.md#requirement-a-renderer-in-preview-sends-no-request-req-swg-014`
- **files**: the library's `Cn*Widget.vue` renderers, their registrations, `tests/components/CnWidgetGrid/miniatureRegistry.spec.js` (new)
- [x] `preview` prop on every library renderer; `sampleContent` on every library registration
- [x] Registry-wide test with the network stubbed, shown failing on a type without sample content
  - In progress on branch `app-lane/widget-kit-1/widget-gallery-previews` (stacked on #3246): `tests/components/miniatureRegistry.spec.js` mounts every gallery type that has sample content in preview with axios and fetch stubbed (20 today, no request), and fails on a type without sample content that is not in `miniatureRegistry.baseline.json`. The baseline (22 data-reading types) may only shrink.
  - 10 Dec 2026 (widget-kit-4): baseline 11 after video (#3412), stats-block (#3413), stages (#3414) and the two legacy aliases `table` / `object-list` leaving the gallery set (surface `legacy`, never offered by a picker). Then tabs (strip only, #3416): then app-tile + app-tiles (#3417): Then chart (sample series through a plain chart of the same kind, no data source): Then related (sample sections handed in through a plain widget, no relations, files or integrations): Then audit-trail (CnAuditTrailCard `sampleEntries`, no read): Then files (sample items, no thumbnail): Then data (sample object through a sample schema, read-only): Then nc-widget (sample items under a sample title, no items API or native callback): Then map and object-geo (a still frame with sample pins, no Leaflet or tiles): baseline empty, every library gallery type has sample content and a preview.

## 2. Placement helpers and the drop outline

### Task 2.1: `widgetPlacement.js`
- **spec_ref**: `.../widget-picker/spec.md#requirement-add-at-places-a-card-without-a-mouse-req-swg-008`
- **files**: `src/utils/widgetPlacement.js` (new, from launchpad `src/utils/addAtChoices.js`), `tests/utils/widgetPlacement.spec.js`
- [x] First free spot, top, bottom and the Add at… order (REQ-SWG-004, REQ-SWG-008)
- [x] Jest ported from launchpad's `addAtChoices` tests, plus the `bottom` order

### Task 2.2: `CnWidgetDropOutline`
- **spec_ref**: `.../widget-picker/spec.md#requirement-a-drop-outline-marks-where-the-card-lands-req-swg-007`
- **files**: `src/components/CnWidgetDropOutline/` (new, from launchpad `src/components/Workspace/DropOutline.vue`), docs page, `tests/components/CnWidgetDropOutline.spec.js`
- [x] Reads column width and row height from `gridElement`; texts in en and nl; `drop` and `cancel`
- [x] Jest ported from launchpad's `DropOutline.spec.js`, plus a 40 px row height

## 3. The miniature

### Task 3.1: `CnWidgetMiniature`
- **spec_ref**: `.../widget-picker/spec.md#requirement-a-cards-miniature-is-the-widget-scaled-down-req-swg-009`
- **files**: `src/components/CnWidgetMiniature/` (new, from launchpad `src/components/WidgetMiniature.vue`), docs page, `tests/components/CnWidgetMiniature.spec.js`
- [x] Inert, `aria-hidden`, renders on view, icon fallback, `#miniature` slot
- [x] Jest: no request, fallback on missing sample content and on a throwing renderer

## 4. The picker

### Task 4.1: `CnWidgetPicker` browsing and choosing
- **spec_ref**: `.../widget-picker/spec.md` REQ-SWG-001 to REQ-SWG-005, REQ-SWG-010, REQ-SWG-011
- **files**: `src/dialogs/CnWidgetPicker.vue` (new, from launchpad `src/modals/WidgetPickerModal.vue` without its stores, assistant, tile form and app request), barrels, `docs/components/cn-widget-picker.md`, `l10n/en.json`, `l10n/nl.json`, `tests/dialogs/CnWidgetPicker.spec.js`
- [x] Catalogue, kinds and sections as props; search with synonyms and the live count; choose, Add widget, double click; unavailable cards; slots
- [x] Jest ported from launchpad's `WidgetPickerModal` tests that do not touch launchpad stores, plus two hosts and the public reason

### Task 4.2: The tray and Add at…
- **spec_ref**: `.../widget-picker/spec.md` REQ-SWG-006, REQ-SWG-008
- **files**: `src/dialogs/CnWidgetPicker.vue`, `tests/dialogs/CnWidgetPicker.drag.spec.js`
- [x] Tray without backdrop, `drag-start` and `drag-end`, Escape; the Add at… menu; a click selects, Add widget and a double click place at the first free spot (REQ-SWG-004)
- [x] Jest ported from launchpad's `WidgetPickerModal.dragAndAddAt.spec.js`; an element-from-point test that the grid takes the pointer during a drag
  - `tests/dialogs/CnWidgetPicker.spec.js` covers the tray, no backdrop, Escape, a drop ending the drag and Add at…; `tests/dialogs/CnWidgetPicker.drag.spec.js` (10 Dec 2026, widget-kit-4) ports launchpad's drag and Add at… spec onto the kit's events: draggable cards and the dataTransfer, the dragend, the named menu, Bottom after the last widget, Top making room, Choose without placing, Escape back to the card, the tray's dragged card, Add at… and Close. The `elementFromPoint` check needs a real layout engine: it is covered by launchpad's Playwright `drag-widget-onto-grid` (4/4 on the kit picker, launchpad#3943).

## 5. The public buildiq square

### Task 5.1: `CnBuildiqSquare`
- **spec_ref**: `.../buildiq-edit-shell/spec.md` REQ-SWG-015, REQ-SWG-016
- **files**: `src/public/components/CnBuildiqSquare.vue` (new), `src/public/index.js`, `docs/components/cn-buildiq-square.md`, `tests/public/CnBuildiqSquare.spec.js`
- [x] Absent unless available; host actions; keyboard menu; board orange
- [x] Jest; `npm run check:public-safe` passes

## 6. Release

- [ ] Changelog entry; minor version bump; publish to npm before launchpad task 1 and portaliq task 1 start
  - 10 Dec 2026 (widget-kit-4): changelog entry under [Unreleased] Added (#3427). The picker ships in the -dev line (2.312.0-dev.97), which launchpad, buildiq and portaliq already run (launchpad#3943, buildiq#2313, portaliq#4085); stable 2.312.2 does not carry it yet. Open only for the minor bump and the stable npm publish, which are the release window's (RELEASE PLEASE). Archive this change once that release is out.
