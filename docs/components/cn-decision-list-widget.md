# CnDecisionListWidget

The `decision-list` built-in widget: a worklist where each row takes one answer from a closed set, a reason, and any fields that answer needs, recorded per row. Board DqMijnWerk draws it as the archival reviews card: destroy, retain or transfer, why, and a new disposal date when retained. hermiq approvals, learniq review queues and integriq approvals use the same widget.

- A row leaves the list once its answer lands, so the user keeps their place.
- A failed read shows an error with a retry, never an empty list: "nothing to decide" and "could not read" are different answers.
- A refusal stays on its row, in the server's own words.

## Usage

```json
{
  "id": "archival-reviews",
  "widgetKey": "decision-list",
  "title": "Archival reviews",
  "props": {
    "content": {
      "source": { "url": "/apps/openregister/api/archival/reviews/pending" },
      "itemsPath": "results",
      "idField": "entryId",
      "title": "{title}",
      "meta": "Disposal date: {archiefactiedatum}",
      "answers": [
        { "value": "destroy", "label": "Destroy" },
        { "value": "retain", "label": "Retain", "fields": [{ "field": "newArchiefactiedatum", "type": "date", "label": "New disposal date" }] },
        { "value": "transfer", "label": "Transfer" }
      ],
      "reason": { "label": "Why?" },
      "submit": { "request": { "url": "/apps/openregister/api/archival/destruction-lists/{listId}/entries/{entryId}/decision" } },
      "emptyText": "You hold no archival decisions right now."
    }
  }
}
```

Recording a retain posts `{ answer: "retain", reason, newArchiefactiedatum: "2031-01-15" }` to that row's url.

## Content

| Key | Description |
|-----|-------------|
| `source` | An endpointSource for the rows (its `responsePath` plucks them) |
| `itemsPath` | A path to the rows inside the response, when `responsePath` is not used |
| `idField` | The row id's path (default `id`) |
| `title`, `meta` | Templates filled from a row, through the app's translate |
| `link` | A URL template filled from a row; the row's title links to it. A template that fills to nothing, or to anything but a path on this server or an http(s) URL, leaves a plain title |
| `parts` | `{ path, template }`: the list at `path` in a row, one line per item filled from `template`, shown under the meta line |
| `answers` | `[{ value, label, fields? }]`; `fields` are `[{ field, type?: "date" \| "text", label?, required? }]` that answer asks for, required by default |
| `answerField` | The key the answer is sent as (default `answer`) |
| `answerLabel` | The answer field's label (default "Your answer") |
| `reason` | `{ label?, required?, field? }`, required by default and sent as `field` (default `reason`); `false` drops it |
| `submit` | `{ label?, request: { method?, url, body? } }`; `url` and `body` are templates filled from the row |
| `emptyText`, `errorTitle` | Texts for an empty list and a failed read |
| `dateParam` | A request parameter for the day. A date picker above the rows starts on the route query's value under this name, else today, sends the day as `YYYY-MM-DD` and keeps a picked day in the route query, so a reload shows the same day |
| `dateLabel` | The date picker's label (default "Day") |
| `total` | `{ path, label? }`: the value at `path` in the whole response, shown above the rows after `label` and a colon (the value alone without a label). Read the rows with `itemsPath` (not `source.responsePath`) so the rest of the response stays readable |

### A worklist per day

Humaniq's close-my-day page reads the rows of one day and shows the minutes still to book:

```json
{
  "source": { "url": "/apps/humaniq/api/my-day/close" },
  "itemsPath": "rows",
  "idField": "object",
  "dateParam": "date",
  "total": { "path": "proposedMinutes", "label": "Minutes to book" },
  "link": "{url}",
  "parts": { "path": "blocks", "template": "{start} to {end}" }
}
```

The widget asks `/apps/humaniq/api/my-day/close?date=2026-12-30` and shows `Minutes to book: 140` above the rows. Picking another day reads that day and writes `?date=` into the page URL. Each row's title links to its `url`, and its time blocks are listed under it.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | Object | `{}` | The configuration above |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `decided` | `{ id, item, body }` | A row's decision landed |
