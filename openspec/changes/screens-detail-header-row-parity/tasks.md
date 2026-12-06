# Tasks: screens-detail-header-row-parity

## Implementation Tasks

### Task 1: Row 2 of the detail header is one line
- **spec_ref**: `openspec/changes/screens-detail-header-row-parity/specs/detail-header-row/spec.md#requirement-row-2-of-the-detail-header-is-one-line`
- **files**: `src/css/look-board-detail.css`, `e2e/harness/ScreensDetailHarness.vue`, `e2e/screens-detail-header-row-parity.e2e.js`
- [x] Implement: the row 2 breadcrumb rules under `.cn-look-board`
- [x] Test: e2e on the harness (`?screensdetail=tabs&header=1`): one line, order, gap, height, both crumbs visible; fails without the rules (pills and crumbs 51px apart)

### Task 2: Live check
- [ ] Pixel diff PtAccount and DqZaak on :8080 after a release (not run: the apps run the released package)
  - DqZaak half done: Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, OpenRegister main ba3ac234, dossiq development c8425a1c (+ dossiq#8465 for the dialog keys), nextcloud-vue 2.312.0-dev.23, user language nl, 1440x900: row 2 is one line at y 180: pills x300 w286, breadcrumb "Alle zaken / 2026-4833" x594 w165 h19, chips x767 (8px gaps), crumbs 14px with padding 0, the record crumb muted rgb(107,107,107). PtAccount half open: blocked: portaliq development (6df4c07) locks nextcloud-vue 2.274.0, which predates this change; it runs once portaliq takes 2.312.0-dev.23 or later.
