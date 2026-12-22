# Proposal: the full flow canvas

## Why

Ruben approved the redesigned flow boards on 21 December 2026: "lets build them, so that we can use them in integriq to make our jira and github sync". The canon is design-system PR #1587: the shared parts in `screens-src/zuiddrecht/` (OrFlowHeader, OrFlowCanvas, OrFlowPalette, OrFlowStep, OrFlowRunStep, OrFlowRunSummary, OrFlowTestRunCard) and the boards OrFlow, OrFlowAddStep, OrFlowDragStep, OrFlowTriggerWebhook, OrFlowList, OrFlowRun and OrFlowTestRun. Where this change and a board differ, the board wins.

Today a flow page is either the DqFlow card grid or the PqFlow canvas page. Both keep a palette or a toolbar beside the graph and add a step at a fixed place, so an author drags it into position and wires it afterwards. The boards add a step where it goes.

## What changes

1. `CnFlowDetail` `floating`: one cluster bottom right (undo, redo, arrange, zoom, fit), calm nodes (chip, title, one line, status), a "+" on every line and after every step nothing follows yet, drops on a line, a "+" or the canvas, ports only on the selected, hovered or focused step, the canvas messages as toasts bottom left, and a "Begin with a trigger" card on an empty flow.
2. `CnFlowStepPickerModal` `docked` and `targetText`: a panel beside the canvas with a context line, search, kinds with counts and a grid of draggable cards. A click places the step at the aimed spot, Enter places the first open match, Esc closes.
3. `useFlowStore`: `redo`/`canRedo`, `stepTarget`/`aimStep()`, `insertStep(type, target)` as one undoable change, and `exportFlow()` over `GET /api/flows/export`.
4. `splitStepEdge` in `utils/flowStepList`: a step placed on a line keeps the first half's exit, label and condition; on a join it takes the source's place.
5. `CnFlowBoard` `layout: 'full'`: the canvas fills the content area; heading top left with the Active switch next to the title; view switch, Save and a More menu (Check, Test, Versions, Copy, Export as JSON, Share, Delete, runs) top right; no palette column; the inspector floats right only while something is open, with help behind an info toggle and log lines folded; an issued webhook key is shown in its trigger's panel.
6. Manifest schema 2.255.0: a flow page's `config.layout` may be `full`.

## Impact

- Consumers: OpenRegister's `flowDetail` page and integriq's flow pages switch to `layout: "full"` after the release. A host on an older library falls back to the card layout.
- Backwards compatibility: every new prop defaults off. `cards` and `canvas` render as before.
- Theming: Nextcloud CSS variables only.

ADRs: 004 (frontend), 017 (component composition), 024/036 (manifest).
