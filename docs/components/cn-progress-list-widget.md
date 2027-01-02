# CnProgressListWidget

The `progress-list` widget: one progress bar per row of an endpoint's array answer. A report page such as a data-quality overview can be manifest config instead of a hand-written view.

- The widget reads its `endpointSource` (`url`, `params?`, `responsePath?`). Sibling widgets with the same `endpointSource` share one request.
- `labelField`, `countField` and `totalField` are dot-paths into a row. A `label` template fills `{field}` tokens from the row and is used instead of `labelField`.
- Each row is one [`CnProgressBar`](./cn-progress-bar.md) item. Without `totalField` the bars are drawn against the sum of all counts.
- While loading the widget says so; when the request fails it shows the error; an empty answer shows `emptyText`.

## Usage

```json
{
  "id": "quality-progress",
  "type": "progress-list",
  "title": "Data quality",
  "content": {
    "endpointSource": { "url": "/apps/stackiq/api/data-quality", "responsePath": "groups" },
    "label": "{type} ({owner})",
    "countField": "stats.filled",
    "totalField": "stats.all",
    "emptyText": "No data yet."
  }
}
```

## Content

| Key | Type | Description |
|-----|------|-------------|
| `endpointSource` | Object | The endpoint to read: `url`, `params?`, `responsePath?`. |
| `labelField` | String | Dot-path of the bar's label in a row. |
| `label` | String | Template with `{field}` tokens from the row; wins over `labelField`. |
| `countField` | String | Dot-path of the bar's count in a row. |
| `totalField` | String | Dot-path of the row's own total; empty measures against the sum of the counts. |
| `emptyText` | String | Text for an empty answer. |

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | Object | `{}` | The widget content, see Content. |
