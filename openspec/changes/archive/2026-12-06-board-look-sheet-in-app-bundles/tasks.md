# Tasks: board-look-sheet-in-app-bundles

### Task 1: The app sheet without the board-look block, the block on demand
- **spec_ref**: `openspec/changes/board-look-sheet-in-app-bundles/specs/library-stylesheet/spec.md#requirement-an-app-bundle-carries-the-board-look-rules-switched-off`
- **files**: `css/index.css`, `rollup.config.js`, `src/utils/boardLookSheet.js`, `src/utils/boardLookStyle.js`, `src/utils/libraryStyle.js`, `scripts/check-library-style.mjs`
- [x] Implement: `dist/nextcloud-vue.base.css`, `boardLookSheet.js` filled at build time, `addBoardSheet`
- [x] Test: `tests/utils/boardLookSheetInApps.spec.js`, `tests/utils/boardLookStyle.spec.js`; `scripts/check-library-style.mjs` after the build

### Task 2: Measure
- [x] Live, reference stack: opencatalogi pages before/after (PR body)
- [x] A board-look app (dossiq, Zuiddrecht set): no unstyled frame, pixel pass of its main pages
  - or-x2, 6 Dec 2026, NC 34.0.6 + PostgreSQL 16.15, OpenRegister main 629ffd83, dossiq development (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, 1440x900. Pages /dashboard, /, /my-queue, /cases, /tasks, /objects, /reports.
  - Unstyled frame: none. A requestAnimationFrame and MutationObserver watcher from page start counted 0 frames on every page in which a `.cn-look-board` element was in the DOM while the board sheet was missing or off; the board element and the active sheet appear in the same frame (723-869 ms).
  - Where the sheet goes: dossiq links the library sheet as `<link href=".../css/nextcloud-vue.css">` (LibraryStylesheetCopy, #2426). `addBoardSheet` finds no `<style>` anchor, so `<style data-cn-library-board>` (319 KB) is appended at the end of `<head>`, after the component styles.
  - Pixel pass: every page compared with the same page after swapping the complete `dist/nextcloud-vue.css` in at the link's place and dropping the board sheet. Differences: 132 px on 6 of the 7 pages, 13,761 px on `/`. All three have one cause: a board-look rule now beats a component's scoped rule of equal specificity, because it comes later. (1) The icon of a text button in the nav footer (Advanced) is 16 px, not 20 px. (2) Nav entry links get 10 px right padding, not 9 px. (3) The dashboard's Nextcloud-widget item titles are 14 px, not 15 px, so the activity column on `/` wraps 4 px shorter per item.
  - DECISION (or-x2): kept as shipped. The board draws 16 px icons in text buttons (DqCases: Downloaden, Acties, the bulk-action buttons), which is what the board-look rule says. This order has been live in every board-look app since 27 Nov, and every board comparison since then was measured against it. The delta spec now says where the sheet goes when the library sheet is a `<link>`.
