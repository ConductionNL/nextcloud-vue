# The checklist widget ticks items through manifest actions

## Why

The `checklist` widget writes a tick only through a record source (`cnRecordChecklist`), which the task engine provides. An app that keeps a checklist behind its own endpoints, such as Shillinq's period close (shillinq#5021), cannot use it and keeps a hand-written view.

## What changes

- `content.checkAction` and `content.uncheckAction` name the manifest actions that tick and untick an item. `@item.<field>` is filled from the raw item, URL-encoded in a url; the page dispatches the action.
- Without them the widget behaves as before.
- `content.addAction` with `content.addFields` draws a small form under a writable list; its values join the action's payload.
