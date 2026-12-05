# Tasks: board-overlay-flag

### Task 1: Overlays read a flag on `<html>`, not a `body:has()` rule
- **spec_ref**: `openspec/changes/board-overlay-flag/specs/library-stylesheet/spec.md#requirement-teleported-overlays-follow-the-board-look-without-a-body-has-rule`
- **files**: `src/utils/boardLookStyle.js`, `src/css/look-board.css`, `src/css/dialog.css`, `tests/utils/boardOverlayFlag.spec.js`, `tests/css/*.spec.js`
- [x] Implement: `BOARD_OVERLAY_FLAG`, `syncBoardOverlayFlag`, `watchBoardOverlays` (started by `enableBoardLookStyle`); the 38 rules rescoped
- [x] Test: `tests/utils/boardOverlayFlag.spec.js`; the css specs read the new scope

### Task 2: Measure
- [x] LaunchPad Workspace trace before/after (style recalculation and restyled elements), see the proposal
