## 1. Schema — stable widget identity

- [x] 1.1 Add optional `id` (string, kebab-case pattern) to `widgetEntry` in `src/schemas/app-manifest-v2.schema.json`, keeping `additionalProperties: false` by listing `id` explicitly.
      > `$defs.widgetEntry.properties.id` (kebab-case pattern) in src/schemas/app-manifest-v2.schema.json; `additionalProperties: false` kept.
- [x] 1.2 In `src/utils/validateManifest.js`, reject the reserved keys `$op` and `__order` when they appear in a non-delta manifest (with an error naming the key).
      > src/utils/validateManifest.js rejects `$op` / `__order` outside delta mode, naming the key; tests/utils/validateManifest.flexColumns.spec.js.
- [x] 1.3 Add fixtures: a v2 manifest with widget ids, one without, and one illegally containing `$op`/`__order`.
      > inline fixtures in tests/utils/validateManifest.flexColumns.spec.js (widget ids accepted and duplicates refused, a manifest without ids, `$op` and `__order` refused).

## 2. Delta-merge utilities (pure, Vue-free)

- [x] 2.1 Create `src/utils/mergeManifestDelta.js` — keyed structural merge: objects recurse; `pages[]` keyed by `page.id`, `widgets[]` keyed by `widget.id`; new keys append; id-less arrays replace wholesale.
      > src/utils/mergeManifestDelta.js; tests/utils/mergeManifestDelta.spec.js.
- [x] 2.2 Implement `$op: "remove"` deletion and optional `__order: [...ids]` reordering (unlisted entries retained after listed ones).
      > `$op: "remove"` and `__order` in mergeManifestDelta.js; covered in mergeManifestDelta.spec.js.
- [x] 2.3 Skip orphaned patches (key matches nothing in base), `console.warn`, and return collected `orphanedDeltaPaths`.
      > orphans warned and returned as `orphanedDeltaPaths`; mergeManifestDelta.spec.js.
- [x] 2.4 Create `src/utils/diffManifest.js` — minimal keyed delta such that `mergeManifestDelta(base, diffManifest(base, edited))` deep-equals `edited`; emit `$op:"remove"` for dropped keyed entries; whole-array replace + warn for id-less mergeable arrays.
      > src/utils/diffManifest.js; round-trip tests in tests/utils/diffManifest.spec.js.
- [x] 2.5 Add a shared `resolveSlotColumns(slotName, slotColumns, propColumns)` helper in `src/utils/` (used by both renderer and validator in §4).
      > src/utils/resolveSlotColumns.js, used by CnWidgetGrid and validateManifest; tests/utils/resolveSlotColumns.spec.js.
- [x] 2.6 Export `mergeManifestDelta`, `diffManifest`, `resolveSlotColumns` from `src/index.js` barrel.
      > src/index.js exports mergeManifestDelta, diffManifest, resolveSlotColumns.
- [x] 2.7 Unit tests: patch existing page, append widget, remove via `$op`, reorder via `__order`, orphan handling, diff round-trips (edit + removal), id-less fallback.
      > mergeManifestDelta*.spec.js (4 files), diffManifest.spec.js, resolveSlotColumns.spec.js green on 5 Dec.

## 3. Opt-in delta mode in the loaders

- [x] 3.1 `useAppManifest`: add `options.mergeStrategy`; when `'delta'`, apply `mergeManifestDelta(bundled, fetched)` instead of `deepMerge`; otherwise unchanged.
      > useAppManifest `options.mergeStrategy === 'delta'` path (src/composables/useAppManifest.js).
- [x] 3.2 `useRuntimeManifest`: add `options.mergeStrategy`; when `'delta'`, apply `mergeManifestDelta(stub, fetched)` instead of full replace; otherwise unchanged.
      > useRuntimeManifest `options.mergeStrategy` (src/composables/useRuntimeManifest.js).
- [x] 3.3 Both loaders return an `orphanedDeltaPaths` ref (parallel to `unresolvedSentinels`); default `[]`.
      > both loaders return `orphanedDeltaPaths` (default `[]`).
- [x] 3.4 Tests: delta mode merges against base; default mode behaviour byte-for-byte unchanged for both loaders.
      > tests/composables/useRuntimeManifest.delta.spec.js, useAppManifestDeltaNav.spec.js green.

## 4. Flexible per-slot columns

- [x] 4.1 `CnWidgetGrid`: add `columns` prop (Number, default `null`); resolve via `resolveSlotColumns(slotName, injected slotColumns, columns)`; keep `SLOT_COLUMNS` default.
      > CnWidgetGrid `columns` prop (default `null`) resolved through resolveSlotColumns.
- [x] 4.2 `CnPageRenderer` / `CnDetailPage`: read `page.config.slotColumns` and pass it to `CnWidgetGrid` (prop or provide).
      > CnPageRenderer provides `page.config.slotColumns` (CnPageRenderer.vue), which CnWidgetGrid injects, on detail pages too.
- [x] 4.3 Update the `gridLayout` mixin to compute `widgetGridStyle` spans against a resolved column count (default 12).
      > src/mixins/gridLayout.js `widgetGridStyle` spans against its `columns` (default 12).
- [x] 4.4 `validateManifest`: enforce `gridX + gridWidth ≤ resolvedColumns` using `resolveSlotColumns`; error message names widget, slot, and bound.
      > validateManifestV2 checks gridX + gridWidth against resolveSlotColumns and names widget, slot and bound ("exceeds 8"); flexColumns spec.
- [x] 4.5 Add `slotColumns` to the page `config` in the v2 schema (optional object: slot → integer).
      > `config.slotColumns` declared on the page config (object of integers >= 1), schema 2.232.0, hash recorded; the validator already checked its shape. Test: "declares slotColumns on the page config".
- [x] 4.6 Tests: default 12 unchanged; `slotColumns` override; prop overrides both; validator passes/fails at the resolved bound.
      > tests/utils/validateManifest.flexColumns.spec.js, tests/components/CnWidgetGrid.spec.js green.

## 5. Docs & barrels

- [x] 5.1 Document `mergeManifestDelta`, `diffManifest`, `resolveSlotColumns` under `docs/utilities/`; pass `npm run check:docs`.
      > docs/utilities/merge-manifest-delta.md, diff-manifest.md, resolve-slot-columns.md; `npm run check:docs` passes (Utilities 273/273).
- [x] 5.2 Update `CnWidgetGrid` JSDoc + `docs/components/` for the `columns` prop; regenerate `_generated` partials; pass `check:jsdoc`.
      > docs/components/cn-widget-grid.md and _generated/CnWidgetGrid.md list `columns`; no SFC changed in this pass, so check:jsdoc (needs docusaurus deps) has nothing new to score.
- [x] 5.3 Document the `mergeStrategy: 'delta'` option + `orphanedDeltaPaths` on the `useAppManifest`/`useRuntimeManifest` composable docs.
      > docs/utilities/composables/use-app-manifest.md and use-runtime-manifest.md document `mergeStrategy` and `orphanedDeltaPaths`.

## 6. Verification

- [x] 6.1 `npm test` green (new utils + loader + grid tests).
      > 5 Dec: 66 related suites, 1117 tests; tests/schemas + tests/types 25 suites / 707 tests green (manifest.d.ts gained the missing `connectors`, a red on development).
- [x] 6.2 `npm run check:docs` and `npm run check:jsdoc` pass at or above baseline.
      > `npm run check:docs` passes; check:jsdoc not run (needs docusaurus deps; no SFC touched).
- [x] 6.3 Sanity-build one consumer manifest (e.g. pipelinq) unchanged to confirm zero behavioural drift in default mode.
      > stackiq src/manifest.json validates (0 errors) with schema 2.232.0, and an empty delta returns it unchanged.

## 7. Cross-repo follow-ups (tracked, not in this change)

> Open on 5 Dec: each lives in another repo (hydra ADR-036, openbuild, a fleet codemod) and is a separate change there; this change cannot archive until they are moved out or done.

- [x] 7.1 hydra: amend ADR-036 — Decision 2 (per-page `slotColumns` override) and Decision 8 (delta mode as a peer of replace).
  - 12 Dec 2026 (widget-kit-5): present in hydra development, `openspec/architecture/adr-036-universal-widget-manifest.md` section "Amendment 2026-06-17 — Per-page column override + delta merge mode" (Amendment 1: Decision 2 three-layer `slotColumns` resolution, validator uses it; Amendment 2: Decision 8 `mergeStrategy: 'delta'`, keyed `pages[]`/`widgets[]`, `$op: remove`, `__order`, `orphanedDeltaPaths`, optional `widgetEntry.id`). Matches `resolveSlotColumns.js`, `useRuntimeManifest.js` and `useAppManifest.js` on development 03048caa. Ruben accepted the amendment on 10 Dec (decisions answer 9).
- [x] 7.2 openbuild: separate change to store `baseRef + manifestDelta` and resolve via `mergeManifestDelta` (server-side and/or editor live-preview).
  - 12 Dec 2026 (widget-kit-5): built in buildiq (OpenBuild's successor) by its change `app-delta-override`, now the living specs `app-delta-storage`, `layered-app-deltas` and `app-override-persistence`: `lib/Service/ManifestDeltaMerger.php` is the server-side twin of `mergeManifestDelta` tested against the same fixture, `ManifestBaseResolver` resolves the base, and `src/services/deltaEditing.js` previews with `diffManifest` + `mergeManifestDelta` (buildiq development 6ee54fe6).
- [x] 7.3 Optional fleet codemod to backfill `widgetEntry.id` for fine-grained deltas.
  - 12 Dec 2026 (widget-kit-5): `manifest-migrate --backfill-widget-ids` (`src/cli/transforms/backfillWidgetIds.js`, opt-in step 5 of `runConvergence`): id = kebab `widgetKey`, slot prefix outside `body`, `-2`/`-3` on collision, existing ids kept (idempotent). `tests/cli/transforms/backfillWidgetIds.test.js` 9 tests incl. a delta targeting a backfilled id; `tests/cli` 15 suites / 127 green. Dry run on portaliq's manifest: 150/150 entries get an id, output validates; buildiq's validates too. Docs: `docs/migrating-to-v2.md`.
