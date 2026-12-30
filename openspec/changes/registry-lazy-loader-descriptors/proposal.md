# Proposal: registry-lazy-loader-descriptors

Status: AGREED (Ruben, 23 Dec 2026, through the coordinator: "yes, design and build" on the every-page global script item) and BUILT (tasks 1-3). Task 4 (OpenRegister adopts it and re-measures) is open.

## Why

OpenRegister loads `openregister-integration-global.js` on every Nextcloud page. It only registers the integration descriptors into the shared registry (`window.OCA.OpenRegister.integrations`); it renders nothing. After openregister#16557 the script still carries the Vue runtime (`@vue/runtime-core`, `runtime-dom`, `reactivity`, `shared`: about 360 KB unminified). Vue enters through this library:

- every built-in descriptor (`src/integrations/builtin/*.js`) and every leaf (`leaves.js`) calls `lazyComponent()` at module evaluation, and `lazyComponent.js` imports `defineComponent`, `h`, `markRaw` and `shallowRef` from `vue`;
- `notes.js` and `tasks.js` import `h` for their adapter components.

The registering bundle never renders those components: lib-owned entries are always rendered from the rendering bundle's own descriptors (`useIntegrationRegistry` + `LIB_INTEGRATION_COMPONENTS`, ADR-019, openregister#1958). So the component values only need to exist in a bundle that renders.

## What changes

- New Vue-free module `src/utils/lazyLoader.js`:
  - `lazyLoader(loader, name)` returns a frozen marker `{ __cnLoader, __cnName }`.
  - `withLazyComponents(descriptor)` turns the marker-valued `tab`, `widget`, `widgetCompact`, `widgetExpanded` and `widgetEntity` keys into enumerable getters.
  - A getter returns `lazyComponent(loader, name)` (memoised, one wrapper per marker) once a materializer is installed, and the marker itself before that.
  - `lazyComponent.js` installs itself as the materializer when it is evaluated (now listed in `sideEffects`).
- Every built-in and leaf descriptor names its components with `lazyLoader` and is wrapped in `withLazyComponents`. The notes and tasks adapters move to `builtin/notes/CnNotesCardAdapter.js`, `builtin/tasks/CnTasksTabAdapter.js` and `builtin/tasks/CnTasksCardAdapter.js`, loaded through a marker.
- `LIB_INTEGRATION_COMPONENTS` imports `lazyComponent.js` and now also maps the leaf ids that have no built-in descriptor (`kvk`, `opencorporates`), so those render from the rendering bundle too.
- `useIntegrationRegistry`'s `resolveTab`, `resolveWidget` and `resolveBaseWidget` materialise a marker they read from the shared registry.
- `scripts/check-integration-parity.js` reads `export const x = withLazyComponents({ id: … })`.

## Not breaking

- In any bundle that has `lazyComponent.js` (every bundle that renders a library component), `notesIntegration.widget` and every other component key reads the same kind of `lazyComponent` wrapper as before. The adapters now sit one lazy step deeper: the wrapper is `LazyCnNotesCardAdapter`, the loaded definition is still `CnNotesCardAdapter`.
- No prop, event, slot or registry method changes. `register()` keeps requiring a truthy `tab` and `widget`; a marker is truthy.
- Rejected alternatives: a breaking registry API (coordinator decision 21 Dec: none), and a non-sanitising l10n path to drop dompurify (security trade, not taken).

## Expected effect

A bundle that imports only `integrations/registry.js`, `integrations/builtin/index.js` and `integrations/builtin/leaves.js` evaluates no Vue. A jest test proves it by making `vue` throw on import. OpenRegister's global script loses the Vue runtime once OR also stops importing `lazyComponent` and `createApp` in its own `externalRegister.js` (task 4).

## Rollback

Revert the commit: the descriptors call `lazyComponent()` again.
