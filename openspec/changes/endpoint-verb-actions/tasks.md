# Tasks

- [x] Check first: `api-call` in `src/utils/actionsDispatcher.js` (payload tokens, download, refresh), `resolveRowActions.js`, `CnMassActionBar` and `manifest-detail-lifecycle-actions`; build only what is missing.
- [ ] Route `api-call` through row actions and bulk actions on `CnIndexPage`, including the endpoint source, with `@row.<field>` tokens.
- [ ] Render the `confirm` intent with the shared confirm dialog in every surface that offers `api-call`.
- [ ] Add the `reason` and `preview` options to the confirm dialog.
- [ ] Lifecycle ribbon on `CnDetailPage` for `api-call` actions.
- [ ] Manifest schema, validator, types, unit tests and docs.
- [x] Spec delta in `openspec/changes/endpoint-verb-actions/`.
