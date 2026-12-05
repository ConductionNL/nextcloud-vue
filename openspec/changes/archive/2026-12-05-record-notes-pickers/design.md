# Design: record-notes-pickers

- `pickers: [{ field, label?, placeholder?, options: [{ value, label }] }]`. Entries without a `field` are skipped.
- Rendered as a grid row (`auto-fit`, 200px minimum), label above each select, before the text field.
- A choice is saved at once through the widget's existing `patch()`; the `saved` event fires as for the text.
- A stored value missing from `options` is appended as its own option, so the record's value is visible and kept.
- Labels and options are translated through the host app's `cnTranslate`, as the outcome already is.
- The values are read from the record when another record comes into view, as the text and outcome are.
