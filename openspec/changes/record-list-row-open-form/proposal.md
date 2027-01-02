# A record-list row action can open a form for that row

## Why

A record list can already call an endpoint for a row, open a dialog or set a field of the page record, but an `open-form` row action does nothing: the list dispatches it without an `openForm` context. So a table that edits one value per row, such as learniq's AI processing disclosure with the school's note per AI feature, still needs a custom Vue view.

## What changes

- A `rowActions` entry (or the one `rowAction`) of `type: "open-form"` opens the shared form dialog for its row. The fields are the action's `formProperties`; the values are the action's `props`.
- `@row.<field>` in the endpoint URL or in a `props` value is filled from the row.
- Saving sends the form's fields to `endpoint.url` with `endpoint.method` (POST by default). On success the list reads again and the dialog closes; on an error the dialog stays open with the server's message.

Tracking: ConductionNL/nextcloud-vue#3937.
