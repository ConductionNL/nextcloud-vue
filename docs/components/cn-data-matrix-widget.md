# CnDataMatrixWidget

A `CnDataMatrix` whose rows, columns and cells come from the manifest, edited in place and saved. Registered under the `data-matrix` widget type, so a gradebook or a compliance matrix is config rather than a hand-written view.

## Content shape

```json
{
  "id": "gradebook",
  "type": "data-matrix",
  "title": "Cijfers",
  "content": {
    "rowHeader": "Leerling",
    "rowSource": { "register": "learniq", "schema": "student", "filter": { "course": "@object.id" }, "labelField": "name" },
    "columnSource": { "register": "learniq", "schema": "test", "filter": { "course": "@object.id" }, "labelField": "name" },
    "cellType": "number",
    "cells": { "register": "learniq", "schema": "grade", "filter": { "course": "@object.id" }, "rowField": "student", "columnField": "test", "valueField": "grade" },
    "columnsPicker": true
  }
}
```

| Key | Meaning |
| --- | --- |
| `rows` / `rowSource` | Static rows `[{ id, label }]`, and/or rows listed from `{ register, schema, filter?, idField = "id", labelField = "name" }`. |
| `columns` / `columnSource` | Static columns `[{ key, label, type? }]`, and/or columns listed from `{ register, schema, filter?, keyField = "id", labelField = "name" }`. |
| `cellType` | `number`, `string` or `tristate` for every column that names no `type`. A tri-state cell cycles yes, no and unknown on a click. |
| `cells` | `{ register, schema, filter?, rowField, columnField, valueField }`: one record per cell; the first record for a cell wins. |
| `cells.embedded` | `{ field, columnField, valueField }` with a `rowSource`: each row record holds its cells as an array under `field`. One column per distinct `columnField` value shows each entry's `valueField`; a cell with no entry shows a dash. An edit PATCHes the row record with the array, the edited entry changed and the others kept. |
| `save` | Optional `{ url, method?, payload? }`: write through an app endpoint instead. Tokens `{value}`, `{object.row}`, `{object.column}`, `{object.cell.<path>}`. |
| `source` | `{ url, params? }`: the app's own endpoint, read once, returning `{ rows: [{ id, label, group? }], columns: [{ key, label }], cells: { <rowId>: { <columnKey>: value } } }`. A row with a `group` shows under a heading row. `params` take the `@objectId`, `@object.<path>` and `@workspace.<key>` tokens: when a page picker (`CnWorkspaceFilterWidget`) changes a workspace value the source is read again, and a picker without a choice leaves its parameter out. With `readOnly` nothing is written. |
| `rowColumns` | `[{ field, label }]`: read-only columns after the cell columns that show a plain field of the row record (a comment, a lifecycle). They are not part of the column picker. The field is a dot-path into the record of `rowSource`. |
| `rowActions[].when` | A condition `{ field, op?, value }`, or a list that must all hold, on the row record. The action is offered only on rows where it holds; a row with no action left shows no menu. Without `when` it is always offered. |
| `readOnlyWhen` | A condition, or a list that must all hold, on the row record. On a row where it holds the cells are read only and nothing is saved. |
| `columnsPicker` | `true` shows a column chooser; the choice is kept in the address as `?columns=a,b`. |
| `title`, `rowHeader`, `readOnly`, `emptyText` | As on `CnDataMatrix`. |

Filters take `@objectId` and `@object.<path>` tokens from the page record; nothing is listed while a token is unresolved.

## Saving

An edited cell is saved at once: its record is PATCHed with the new `valueField`, a missing record is created with the row, column, value and the resolved `cells.filter` fields, or with `save` the app endpoint is called. A refused save puts the cell back and shows the server's words. The widget emits `saved` with `{ rowId, colKey, value }`.

## Props

| Prop | Type | Description |
| --- | --- | --- |
| `content` | Object | The widget configuration above. |
| `objectData` | Object | The current detail-page record, for `@object.<path>` tokens. |
| `objectId` | String / Number | The current record id, for `@objectId` tokens. |
