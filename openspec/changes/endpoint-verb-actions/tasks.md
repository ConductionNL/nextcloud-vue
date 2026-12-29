# Tasks

- [x] Check first: `api-call` in `src/utils/actionsDispatcher.js` (payload tokens, download, refresh), `resolveRowActions.js`, `CnMassActionBar` and `manifest-detail-lifecycle-actions`; build only what is missing.
- [x] Route `api-call` through row actions and bulk actions on `CnIndexPage`, including the endpoint source, with `@row.<field>` tokens.
- [x] Render the `confirm` intent with the shared confirm dialog in every surface that offers `api-call`.
- [x] Add the `reason` and `preview` options to the confirm dialog.
- [x] Lifecycle ribbon on `CnDetailPage` for `api-call` actions.
- [x] Manifest schema, validator, types, unit tests and docs.
- [x] Spec delta in `openspec/changes/endpoint-verb-actions/`.
