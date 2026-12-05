# Tasks: cross-app-quick-actions

- [x] `utils/actionPermission.js`: `actionRequirement`, `checkActionPermission` over `/api/scopes`, cached per pair, `force` on press, fail closed
- [x] `actionNeedsResolve` takes `open-form`; CnActionButtons looks the record up again when the form opens and seeds `props` with `@resolved`
- [x] CnActionButtons: `requires` disables (or hides) with the reason; re-check on press refuses with a toast
- [x] `{resolved.<path>}` in a label, filled after translation
- [x] schema 2.205.0 (`requires`, `requiresReason`, `resolve` on open-form), hash ledger, docs
- [x] unit tests: permission util, CnActionButtons requires + resolved label + open-form resolve
