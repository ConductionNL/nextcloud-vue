# Tasks: flow-board-canvas-layout

### Task 1: A quiet run
- **spec_ref**: `openspec/changes/flow-board-canvas-layout/specs/flow-board/spec.md#requirement-a-run-on-a-board-flow-page-shows-no-editing-chrome`
- **files**: `src/components/CnFlowDetail/CnFlowDetail.vue`, `src/components/CnFlowsPage/CnFlowBoard.vue`
- [x] Implement: `quietRun` prop; CnFlowBoard passes it
- [x] Test: `tests/components/CnFlowBoardCanvasLayout.spec.js`

### Task 2: The canvas layout
- **spec_ref**: `openspec/changes/flow-board-canvas-layout/specs/flow-board/spec.md#requirement-a-flow-page-can-be-laid-out-as-a-canvas-page`
- **files**: `src/components/CnFlowsPage/CnFlowBoard.vue`, `src/components/CnFlowsPage/CnFlowEditorPage.vue`, `src/components/CnFlowDetail/CnFlowDetail.vue`, `docs/components/cn-flow-editor-page.md`, `docs/components/cn-flow-detail.md`
- [x] Implement: `layout: "canvas"`, `toolbar-end` slot, floating inspector, run header pills, run card over the canvas
- [x] Test: `tests/components/CnFlowBoardCanvasLayout.spec.js`

### Task 3: Open (not in this change)

Built by the follow-up change `flow-board-canvas-chrome` (its tasks 1-3) and the main flow-board spec; verified on
development 5 Dec 2026 (`CnFlowBoardCanvasChrome.spec.js` + `flowBoardInspectorFields.spec.js` 24/24,
`CnFlowBoardCanvasLayout.spec.js` + `CnFlowDetailRunPicture.spec.js` green).

- [x] Header Meer menu (PqFlow, PqFlowRun 19): `CnFlowBoard.vue` `flow-board-more` (play, back, runs, last run)
- [x] Last run pill on the path line (PqFlow 11): `CnFlowBoard.vue` `lastRunPill`, `flow-board-last-run`
- [x] Outcome legend as a titled card with the zoom (PqFlowRun legend): `#toolbar-start` legend in a run
- [x] Board inspector form per step type (PqFlow 3, 4, 15-19): `CnFlowBoard.vue` `stepFields` from the catalogue's `configForm` (requirement "The flow board inspector edits the selected step's settings and names its outcomes"); the per-type `configForm` data stays with each step's owner (flow-board-canvas-chrome, open item)
