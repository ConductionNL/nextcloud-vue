# CnChecklistWidget

The checklist a record carries, ticked in place on its detail page. It is the `checklist` widget.

- The items are read off the record in view: `content.path`, `checklist` by default. Each item is `{ id, label, description, checked }` unless `content` names other fields.
- A tick is written through the detail page's record source (`cnRecordChecklist`). CnDetailPage provides it when its source can check items, as the `tasks` source does through the task engine.
- The box follows the record the write answers with, so a refused tick leaves the item as it was.
- Without a source that can write, or on a record the source says can no longer be ticked, the list is read-only.
- An item without an id is left out: the write addresses an item by its id, and a box that cannot be saved would look saved.

## Usage

```json
{
  "id": "task-checklist",
  "type": "checklist",
  "title": "Checklist",
  "content": { "path": "checklist", "emptyText": "This task has no checklist." }
}
```

## Ticking through the app's own endpoints

A record whose checklist sits behind the app's own endpoints names them as actions instead of relying on a record source. Both must be given; the page dispatches them and refreshes after the call.

```json
{
  "id": "period-checklist",
  "type": "checklist",
  "title": "Close checklist",
  "content": {
    "path": "taskChecklistItems",
    "labelField": "description",
    "checkedField": "resolved",
    "checkAction": { "type": "api-call", "method": "POST", "url": "/apps/shillinq/api/period-close/@objectId/checklist/@item.id/resolve", "refresh": true },
    "uncheckAction": { "type": "api-call", "method": "POST", "url": "/apps/shillinq/api/period-close/@objectId/checklist/@item.id/reopen", "refresh": true },
    "addAction": { "type": "api-call", "method": "POST", "url": "/apps/shillinq/api/period-close/@objectId/checklist", "refresh": true },
    "addFields": [
      { "key": "category", "label": "Category", "type": "select", "options": [{ "value": "ap", "label": "Payables" }, { "value": "other", "label": "Other" }] },
      { "key": "description", "label": "Description" }
    ]
  }
}
```

## Content

| Key | Default | Description |
|-----|---------|-------------|
| `path` | `checklist` | Where the items sit on the record |
| `idField` | `id` | An item's id |
| `labelField` | `label` | An item's label |
| `descriptionField` | `description` | A line under the label |
| `checkedField` | `checked` | Whether the item is ticked |
| `emptyText` | | Shown when the record carries no items, through the app's translate |
| `checkAction` | | A manifest action run to tick an item, usually `api-call`; `@item.<field>` is filled from the raw item (URL-encoded in `url`) and `@objectId` by the page. Needs `uncheckAction` too |
| `uncheckAction` | | The action run to untick an item, filled the same way |
| `addAction` | | An action run by the add form under the list; the form's values join its `payload` by field key. The form shows only while the list can be written |
| `addFields` | `[]` | The add form's fields: `[{ key, label, type: "text" \| "select", options?: [{ value, label }], required? }]` (required by default) |
| `addLabel` | `Add item` | The add button's label, through the app's translate |
| `summaryInHeader` | `false` | `true`: "2 of 4 done" is the line under the card title instead of a line above the items (DqTaak "Checklist") |

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | Object | `{}` | The configuration above |
| `objectData` | Object | `null` | The record in view, as the detail page hands it to a widget |

## What it reads

| Injection | Description |
|-----------|-------------|
| `cnRecordChecklist` | The record source's checklist writer, provided by CnDetailPage |
| `cnObjectContext` | The detail page's record context |
| `cnTranslate` | The app's translate |
