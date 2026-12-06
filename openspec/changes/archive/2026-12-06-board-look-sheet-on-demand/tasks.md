# Tasks: board-look-sheet-on-demand

### Task 1: Board-look rules in their own sheet, off until used
- **spec_ref**: `openspec/changes/board-look-sheet-on-demand/specs/library-stylesheet/spec.md#requirement-the-board-look-rules-are-active-only-where-the-board-look-is-used`
- **files**: `src/css/index.css`, `src/css/look-board-sheet-start.css`, `src/css/look-board-sheet-end.css`, `src/utils/libraryStyle.js`, `src/utils/boardLookStyle.js`, `rollup.config.js`, `src/composables/useLook.js`, `src/components/CnAppRoot/CnAppRoot.vue`, `src/components/CnPageRenderer/CnPageRenderer.vue`, `src/components/CnDetailPage/CnDetailPage.vue`
- [x] Implement: markers in `css/index.css`, `splitBoardLook`, the board sheet in `installLibraryStyle`, `enableBoardLookStyle` and its callers
- [x] Test: `tests/utils/boardLookStyle.spec.js`; `scripts/check-library-style.mjs` after the build

### Task 2: Measure
- [x] Live, reference stack: opencatalogi Dashboard (default look) before/after, and a board-look app (dossiq, Zuiddrecht set) to confirm no unstyled frame and no cascade change (pixel pass of its main pages)
  - or-x2, 6 Dec 2026, NC 34.0.6 + PostgreSQL 16.15 served by `php -S` (not the nginx reference stack), OpenRegister main 629ffd83, opencatalogi development (nextcloud-vue 2.312.0-dev.13), setup wizard completed, 1440x900, 13 dashboard widgets.
  - opencatalogi Dashboard, interleaved, 9 loads each after a warm-up. As shipped (board block not on the page): style recalculation median 142 ms, layout 104 ms, last widget in the DOM at 2027 ms. With the board block put back as an active `<style>` right after the library link (the state before this change and board-look-sheet-in-app-bundles): 152 ms, 137 ms, 2056 ms. The gain is real but much smaller on this stack than the reference-stack figures in the proposal. `.cn-look-board` rules active on the page: 39 as shipped against 1693 with the block, see the next note.
  - The 39 are not in the board block. They come from component sheets outside the markers: mostly form-field.css's opt-in label rules (no `:has()`), plus dialog.css's board-look user-settings dialog (4 rules with `:has()`), one in table.css, one in patches.css, and the default-look header rule in page-header.css that names the class only in `:not(.cn-look-board *)`. They stay in the base sheet; 4 `:has()` rules against about 260 is not worth a cascade move.
  - Board-look app (dossiq, Zuiddrecht set): no unstyled frame on 7 main pages; the pixel pass found a cascade change towards the board, not a regression. Measurements and DECISION under board-look-sheet-in-app-bundles Task 2.
