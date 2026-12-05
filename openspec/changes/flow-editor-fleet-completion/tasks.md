# Tasks — flow editor fleet completion

## 1. Release (human gate)

- [x] 1.1 Merge nextcloud-vue `development` → `beta` (human approval — this is
      the fleet's promotion gate and is deliberately not automated).
      > 5 Dec 2026 (or-x1, overflow): done by the promotion owner. Tag `v2.312.0-beta.1`
      > (cb625a30) exists and npm published `2.312.0-beta.1` on 3 Dec 11:51Z.
- [x] 1.2 Verify the release actually published: the git tag moved AND
      `npm view @conduction/nextcloud-vue dist-tags` carries the new version.
      A green Release run that publishes nothing has happened before.
      > 5 Dec 2026 (or-x1, overflow): tag `v2.312.0` (64fa6ef6) exists and
      > `npm view @conduction/nextcloud-vue dist-tags` reads latest 2.312.0 (published
      > 3 Dec 13:58Z), beta 2.312.0-beta.1, dev 2.312.0-dev.22. Every one is past 2.4.

## 2. Lockfile bumps + shim removal (one PR per app)

- [x] 2.1 openregister: bump `@conduction/nextcloud-vue` ≥ 2.4 (package.json +
      lockfile), delete FlowDetailSidebar's transition save/run handlers,
      collapse `flow-controls.spec.ts` / `flow-engine.spec.ts` to the toolbar
      path and drop the `NEW_EDITOR` gates.
      > 5 Dec 2026 (or-x1, overflow): done on openregister main 4d1992a9. package.json
      > locks `^2.312.0-dev.21`; `src/views/flows/FlowDetailSidebar.vue` is a 21-line
      > wrapper with no transition handlers; no `NEW_EDITOR` gate is left in `src/` or
      > `tests/` (the two remaining mentions in `tests/e2e/ci/flow-controls.spec.ts` are
      > comments explaining why the gate was removed). The flow list is no longer
      > `FlowsIndex.vue` but a manifest index page over `entitySource: flows`.
- [x] 2.2 openconnector: same bump; same shim removal in FlowDetailSidebar and
      `flows-editor.spec.ts`.
      > 5 Dec 2026 (or-x1, overflow): done on openconnector development. package.json
      > locks `^2.312.0-dev.20`; `src/views/Flow/FlowDetailSidebar.vue` is a 22-line
      > wrapper with no transition handlers; no `NEW_EDITOR` left in `src/` or `tests/`.
- [x] 2.3 openbuild: bump only (its picker + modal are version-agnostic).
      > 5 Dec 2026 (or-x1, overflow): openbuild is buildiq now; buildiq development
      > locks `2.312.0-dev.14` (package.json and lockfile).
- [ ] 2.4 hermiq: bump only — verifies its flow list's "New flow" button
      renders (the `#header-actions` slot fix reaches it with no code change).
      > 5 Dec 2026 (or-x1, overflow): bump done, hermiq development locks 2.283.0.
      > The button itself changed shape: hermiq's flow list is now the manifest index
      > page `FlowIndex` over `entitySource: flows` (plus the `/graphs` alias), so
      > "New flow" is CnIndexPage's built-in add, not a `#header-actions` slot.
      > Open: the live render check (no live stack this run: the sandbox refused
      > starting PostgreSQL under a separate user).
- [x] 2.5 Fleet decision: `#actions` or `#header-actions` for index-page
      create buttons — one answer, applied to both flow lists.
      > 5 Dec 2026 (or-x1, overflow): settled by the manifest migration, neither slot.
      > Both flow lists (openregister `flows`, hermiq `FlowIndex`) are manifest index
      > pages over the named `flows` source and use CnIndexPage's built-in add button.
      > `#header-actions` and `#actions` both still render (CnIndexPage.vue, the
      > `#actions` template) for pages that need an extra button.

## 3. hermiq parity port (order = value per unit of risk)

- [ ] 3.1 Store: `flowDocument` write-normalisation (endpoint-list collapse,
      edge `type`/`config` strip), run-replay state, `flowBranches.js` moved
      across intact.
- [ ] 3.2 CnFlowDetail: ports (in / out:<branch> / loop body), branch
      arithmetic + orphaned-branch edges, edge label chips (`labelT`),
      per-edge drawing style, context menu + keyboard parity, run-replay
      overlay, annotations.
- [ ] 3.3 CnFlowSidebar: lazy per-run detail + per-step payload fold-outs,
      Refresh, the four Runs empty states.
- [ ] 3.4 Dialogs: NodeEditModal (no agent pane), PayloadModal,
      ConnectionEditModal, RunLogModal, RunFlowDialog, DeadEndWarningDialog.
- [x] 3.5 Switch hermiq's manifest routes (incl. legacy `/graphs` aliases) to
      the shared components; delete FlowBuilder/FlowSidebar/flowEditor store.
      > 5 Dec 2026 (or-x1, overflow): done on hermiq development. `FlowDetail`
      > (`/flows/:id`) and `FlowDetailLegacyRedirect` (`/graphs/:id`) are `type: flow`
      > pages, `FlowIndex` (`/flows`) and `FlowIndexLegacyRedirect` (`/graphs`) are
      > index pages over `entitySource: flows`; `src/registry.js` registers the shared
      > `CnFlowSidebar`. No FlowBuilder, FlowSidebar or flowEditor store is left in
      > `src/` (`src/store/modules` holds object.js and settings.js only).
- [ ] 3.6 e2e: hermiq's flow surface on the shared components, asserting a
      hydra flow (branch ports + edge titles) renders and round-trips
      unchanged.
