# Endpoint verb actions: confirm, reason, preview and bulk for `api-call`

## Why

Approve, reject, retry, pause and similar verbs are still hand-written pages in most apps. The manifest already has an `api-call` action, but only some surfaces offer it with a confirm step, and none of them can ask for a reason, show a preview before commit or run the call over selected rows. With those four pieces, an app author declares the verb in the manifest and needs no page of its own (story ConductionNL/nextcloud-vue#3766).

## What exists on `development`

- `src/utils/actionsDispatcher.js` runs `api-call`: POST, PUT or DELETE, deep `@`-token payload, a toast, a page refresh and a file download. Its `confirm` field is intent: the surface that renders the action must confirm before it dispatches.
- `CnIndexPage` header actions honour that intent: a header `api-call` with `confirm` opens a confirm dialog (`headerApiCallPending`, test id `cn-index-header-api-call-confirm`) before the call.
- `CnIndexPage` row actions dispatch `api-call` through `resolveActionHandler` in `src/components/CnIndexPage/manifestActionDispatch.js`, with `{field}` row tokens and a list refresh. That path does **not** read `confirm`, so a row action declared with `confirm: true` runs at once.
- `CnMassActionDialog` is a two-phase confirm dialog for one action on many rows, but no manifest `api-call` reaches it: bulk actions cannot be `api-call`.
- `CnRowActions` already filters row actions by `visibleWhen` (and `visible`) per row, through `isRowActionVisible` in `src/utils/rowActionAvailability.js`, so the `visibleWhen` scenario needs a test over an `api-call` row action, not new code.
- No dialog offers a reason field or a preview step.

## What changes

1. A row `api-call` with `confirm` opens the shared confirm dialog before the call, as a header `api-call` already does (built on this branch).
2. A bulk action of type `api-call` runs once per selected row, or once with every id when `bulk: "batch"`, and reports how many calls succeeded and failed.
3. `reason: { label, required, field }` adds a reason field to the confirm dialog and sends its value in the body under `field`; a required reason blocks Confirm while empty.
4. `preview: { url }` calls the preview url first, shows its answer in the dialog, and only Commit sends the real call.
5. `visibleWhen` on a row field hides a row action on rows it does not match.
6. A detail page shows its lifecycle `api-call` actions as one header ribbon beside the record's status pill.
7. The manifest schemas (v1 and v2), `validateManifest.js` and `src/types/manifest.d.ts` accept `reason`, `preview` and `bulk`.

## Out of scope

Converting app pages to these actions: each app's own stories do that once this lands.
