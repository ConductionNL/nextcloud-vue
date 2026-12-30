# Tasks: flow-full-canvas

Board canon: design-system PR #1587. Run `npm test` on the flow folders and `npm run lint` after each group.

## 1. Canvas
- [x] 1.1 `useFlowStore`: redo, `stepTarget`/`aimStep()`, `insertStep()` (tests/composables/useFlowStoreInsertStep.spec.js)
- [x] 1.2 `splitStepEdge` (tests/utils/flowStepSplit.spec.js)
- [x] 1.3 `CnFlowDetail` `floating`: cluster, calm nodes, "+" on lines and after loose steps, drops, empty card (tests/components/CnFlowDetailFloating.spec.js)
- [x] 1.4 CSS for `.cn-flow-detail--floating`: cluster card, round "+", target and drag states, clamped text, dashed empty card, ports on focus only, toasts bottom left
- [x] 1.5 `CnFlowStepPickerModal` `docked` (tests/dialogs/CnFlowStepPickerDocked.spec.js)

## 2. Board
- [x] 2.1 `CnFlowBoard` `layout: 'full'`: floating heading, switch next to the title, view switch, Save, More menu (Check, Test, Export as JSON, Share, runs), no palette, inspector only when open, webhook key in the trigger's panel (tests/components/CnFlowBoardFullLayout.spec.js)
- [x] 2.2 `useFlowStore.exportFlow()` and `utils/downloadJson` (tests/utils/downloadJson.spec.js)
- [x] 2.3 `CnFlowEditorPage` passes `layout` through; schema 2.255.0 accepts `full`
- [x] 2.4 More menu: Versions (CnFlowLifecycleControls in the inspector), Copy (`store.duplicate`, opens the copy), Delete (confirmation, `store.remove`, back to the list)
- [x] 2.5 Inspector: help behind an info toggle, log lines in `<details>` with the last-run link
- [x] 2.6 Webhook trigger panel (OrFlowTriggerWebhook): address and copy, key once, "Make a new key" (`rotateSecret` + save), the check per authentication method, run input, run as

## 3. Docs and l10n
- [x] 3.1 docs/components/cn-flow-detail.md (`floating`), docs/components/cn-flow-editor-page.md ("The full canvas")
- [x] 3.2 Dutch for every new string

## 4. Browser
- [ ] 4.1 Walk through in a Nextcloud: add a step by click, drag and keyboard; select, collapse the panel; switch to Lijst; open a run. Compare with the board previews.
