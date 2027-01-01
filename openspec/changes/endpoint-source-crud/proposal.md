# Endpoint source CRUD

## Why
Lists that are not OpenRegister objects (44 pages across dossiq, filinq, learniq, opencatalogi, pipelinq and shillinq) still need a hand-written page, because an index or detail page over an app's own endpoint can read rows but cannot create, edit or delete them, and cannot show a single record without an id.

## What changes
- CnIndexPage takes its form fields from a manifest `form.fields` list when the page has no OpenRegister schema; the save goes through the existing `saveEndpoint`.
- The endpoint source deletes a row through `sourceConfig.deleteEndpoint`, after the shared confirm dialog.
- CnDetailPage reads the one record of a `sourceConfig.singleton` endpoint on a route without `:id`.
- `visibleIf` gets a `contains` operator for list values such as `user.groups`.
- The cards view of an endpoint index carries the row actions, as the table view does (already true; now tested).

Story: ConductionNL/nextcloud-vue#3765.
