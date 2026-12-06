# Tasks: layout-phone-width

> Sibling halves of humaniq `self-service-mobile` and larpinq `admin-phone-friendly-pages`. `kind: code`.
> Checkbox budget: 6 tasks x 2 = 12 unindented `- [ ]` lines (cap 20).

## Implementation tasks

### Task 1: The phone check first
- **spec_ref**: `openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-the-phone-layout-is-checked-where-layout-exists`
- **files**: `e2e/phone-width.e2e.js`, `e2e/harness/` pages as needed
- **acceptance_criteria**:
  - Four pages at 360 by 740 assert no horizontal scroll and a visible first heading
  - Written first and shown red on development for the table and the dashboard, so the later tasks turn it green
  - Verify: `npm run test:e2e -- phone-width`
- [x] Implement
  - opencatalogi lane, 5 Dec: `e2e/phone-width.e2e.js` checks four pages at 360 by 740: the board index page with its table (screensindex, box 312px inside the harness's 24px padding), the board dashboard (l4 phone-board), CnFormDialog (fd) and the detail page (relation, `&phone=1`). Each must show its first heading, keep every seen element inside its own box, have no sideways scroller and leave the window unscrolled. Written after tasks 2, 3 and 5 landed, so it was not seen red on development first. A measured gap it found and fixed: the narrow table's clipped header row is now `display: block`, so its clip holds. The harness's own plain tab strip in `l8=dialog-one-scroll` runs past the dialog, so the check uses the real CnFormDialog instead.
- [x] Test
  - `npx playwright test e2e/phone-width.e2e.js`: 4/4 in Chromium; the data-table, narrow-object-table, fit-parity and scroll-focusable e2e stay green; jest CnDataTable* 260/260.

### Task 2: Cards for a narrow table
- **spec_ref**: `openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-a-narrow-table-shows-its-rows-as-cards`
- **files**: `src/components/CnDataTable/CnDataTable.vue`, `src/css/index-page.css`, `tests/components/CnDataTableNarrow.spec.js`
- **acceptance_criteria**:
  - Container query at 600 px with a ResizeObserver fallback class; `stackOnNarrow: false` keeps the table
  - Selection, row actions, row click and focus work on cards
  - Verify: jest for the fallback class and markup; the phone check for layout
- [x] Implement
  - opencatalogi lane, 5 Dec: `stackOnNarrow` (default true) on CnDataTable; a ResizeObserver on the scrollport sets `cn-data-table--narrow` under 600px of the table's own box, styled in `src/css/table.css` (no media query). No CSS container query: `container-type: inline-size` on the scrollport collapses it to zero width inside a shrink-to-fit host (flex item, inline-block, table cell), so the measured class is the mechanism. A `fitWidth` table keeps its fitted layout (narrow-object-table-widgets), and `CnObjectListWidget` keeps its fit-to-card stages unless `content.stackOnNarrow` is true (its widgets are board-drawn tables in dashboard cells).
- [x] Test
  - jest `tests/components/CnDataTableNarrow.spec.js` 7/7 (narrow class, labels, title cell, 480 vs 800, opt-out, fitWidth, unmeasured, selection + row actions + row click); Playwright `e2e/data-table-narrow-cards.e2e.js` 3/3 in Chromium (360px box and 480px pane on a 1440px screen: cards, sideways overflow 0, header hidden; 800px keeps the table; opt-out overflows); data-table pinned/scroll, narrow-object-table, dashboard-layout/phone, header affordances and fit-parity e2e green.

### Task 3: Dashboard reflow by default
- **spec_ref**: `openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-a-dashboard-reflows-to-one-column-at-phone-width`
- **files**: `src/components/CnDashboardPage/CnDashboardPage.vue`, `tests/components/CnDashboardPageResponsive.spec.js`
- **acceptance_criteria**:
  - `getDashboardColumnOpts()` is passed unless the page supplies `columnOpts` or `responsive: false`
  - Verify: jest; the phone check
- [x] Implement
- [x] Test  (jest: tests/components/CnDashboardPageResponsive.spec.js 5/5, ScreensDashboardPhone updated; the phone check comes with task 1)

### Task 4: Action bar and sidebar
- **spec_ref**: `openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-the-index-pages-controls-fit-a-phone`
- **files**: `src/components/CnActionsBar/CnActionsBar.vue`, `src/components/CnIndexSidebar/CnIndexSidebar.vue`, `tests/components/CnActionsBarNarrow.spec.js`
- **acceptance_criteria**:
  - Add and search stay; other actions fold into one menu; the sidebar is a full-width panel with close
  - Verify: jest; `npm run check:a11y`; the phone check
- [x] Implement
  - Part done (opencatalogi lane, 5 Dec, nextcloud-vue PR below): at 640px window width or less CnActionsBar passes `inline: 0` to its Actions menu, so the inline actions fold into the one menu and return when the window widens (jest `tests/components/CnActionsBarNarrow.spec.js` 4/4). The board look's index sidebar no longer keeps its 360px below 512px: it takes 100vw, as NcAppSidebar does by itself (checked in Chromium: computed `--app-sidebar-width` 100vw at 360px, 360px at 1024px); NcAppSidebar brings the close button. Open: the page's own `#actions` slot buttons and the sort select stay in the bar (a slot cannot be moved into NcActions; needs a declared-actions route), the board look's row-1 chips, and `npm run check:a11y` plus the phone check (task 1).
  - Rest (dossiq-1 lane, 6 Dec): the sort select folds too. At 640px window width or less, with an Actions menu present, CnActionsBar drops its sort NcSelect from the bar and lists the sort options in the Actions menu as one radio group under a "Sort by" caption (NcActionCaption + NcActionRadio, the current choice checked, a pick emits `sort-change` as before); it returns to the bar when the window widens, and stays a select on a page with `showActionsMenu: false`. So on a phone the bar keeps Add, search, the view switch and the one menu. The page's own `#actions` slot buttons are the host's markup and stay where the host put them: an action that should fold on a phone is declared as a header action (`headerActions` / manifest `config.headerActions`), which already lives in the Actions menu. The board look's row-1 chips are filters, not actions, and stay as the board draws them.
- [x] Test
  - jest `tests/components/CnActionsBarNarrow.spec.js` 8/8 (4 new: sort stays in the bar wide, folds into the menu on a phone with the current option checked and emits `sort-change`, comes back on widen, stays a select without a menu); all 20 CnActionsBar suites 108/108; `npm run check:a11y` 37 suites / 176 tests green; Playwright `e2e/phone-width.e2e.js` + `e2e/data-table-narrow-cards.e2e.js` 7/7 in Chromium.

### Task 5: Full-screen forms and the detail page
- **spec_ref**: `openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-forms-are-full-screen-at-phone-width`
- **files**: `src/components/CnFormDialog/CnFormDialog.vue`, `src/css/detail-page.css`, `tests/components/CnFormDialogNarrow.spec.js`
- **acceptance_criteria**:
  - The dialog asks for full size at phone width; Save stays in view; the detail grid and tabs stack
  - Verify: jest; the phone check
- [x] Implement
  - Part done (thematiq lane, 5 Dec): CnFormDialog asks for `size: full` at 640px window width or less (matchMedia, follows a resize; jest tests/components/CnFormDialogNarrow.spec.js 4/4). Open: the board look, where CnDialog pins `normal`, and the detail grid and tabs stacking in detail-page.css.
  - Rest (opencatalogi lane, 5 Dec): the board look is not a gap. Its phone dialog is the board's bottom sheet (PqMobiel, `src/css/dialog.css` under 600px: full width, as tall as its content up to the screen less the header, body scrolling between head and footer), so CnDialog keeping `size: normal` there is by design. The boards are canon, so no full-screen override. The detail page already stacks: measured at 360 by 740 in both looks, no element past the window and no sideways scroll; the harness gained `&phone=1` so its box follows the window.
- [x] Test
  - jest `tests/components/CnFormDialogNarrow.spec.js` 4/4 (thematiq lane). Playwright `e2e/dialog-phone-full.e2e.js` 3/3: at 360px the board and Nextcloud dialogs take the full width, Save is in view and stays put while the body scrolls, and the page does not scroll sideways (control: a desktop board dialog keeps its frame). `e2e/detail-page-phone.e2e.js` 2/2: the detail page fits 360px in one column in both looks; screens-relation-pages stays green.

### Task 6: Docs
- **spec_ref**: `openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-a-narrow-table-shows-its-rows-as-cards`
- **files**: `docs/components/cn-data-table.md`, `docs/components/cn-dashboard-page.md`, `docs/components/cn-index-page.md`
- **acceptance_criteria**:
  - Docs describe the breakpoint, `stackOnNarrow` and `responsive`
  - Verify: `npm run check:docs`, `npm run check:docs-fresh`
- [x] Implement
  - opencatalogi lane, 5 Dec: `stackOnNarrow` and the 600px box breakpoint in cn-data-table.md (and the SFC doc), `config.stackOnNarrow` in cn-index-page.md, `responsive` / `columnOpts` and the 640px reflow for every look in cn-dashboard-page.md (its "On a phone" section said board look only).
- [x] Test
  - `npm run check:docs`: all accuracy checks passed; `check:docs-fresh` (vue-docgen-cli 4 regenerated): docs/components/_generated/ matches.
