# A row's dialog receives the row and its id

## Why

A record list's row action can open a dialog (`type: "open-modal"`). The list handed the dialog only `row`. A dialog that reads `object` and `objectId`, as `CnActionDialog` does for its summary and its `@objectId` url token, could not name the row or call the row's own url when the row's id sits in another field than `uuid` or `id` (`rowIdField`). CnIndexPage's row actions already pass `object` and `objectId`; the record list now does the same.

Found reviewing ConductionNL/openregister#17246, whose Revoke dialog posted to `/api/delegations/@objectId/revoke` without the grant's id.

## What changes

- `CnRecordListWidget.runRowActionEntry` gives an `open-modal` entry's dialog `object: row` and `objectId` (the row's id by `rowIdField`, else `id`, else `@self.id`) before the entry's own props, so an entry that names its own `objectId` keeps it. `row` stays, for existing dialogs.

## Impact

- Component: `CnRecordListWidget` (`rowActions` entries only; the single `rowAction` is unchanged).
- No prop, event or slot changes.

Tracking issue: ConductionNL/nextcloud-vue#3708
