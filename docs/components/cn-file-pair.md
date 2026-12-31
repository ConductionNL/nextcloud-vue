# CnFilePair

Two (or more) files of one record, one shown at a time, with the findings of one of them. Registered as the `file-pair` widget type for detail pages.

It was made for reviewing a redacted document: switch between the redacted copy and the original, open either in the viewer, and see what was found in the redacted copy with its kept and rejected counts. It names no procedure: the record, the file fields and the findings endpoint come from `content`.

## Usage

On a detail page the widget reads the object the page loaded (`objectData`), so `content` only names the file fields and the findings:

```json
{
  "type": "file-pair",
  "content": {
    "files": [
      { "key": "redacted", "label": "Redacted version", "path": "anonymizedDocument" },
      { "key": "original", "label": "Original", "path": "document" }
    ],
    "findings": {
      "url": "/apps/openregister/api/entity-relations",
      "file": "redacted",
      "labelField": "entityName",
      "statusField": "status",
      "keptValues": ["confirmed"],
      "rejectedValues": ["rejected"],
      "link": "/apps/openregister/entities/{entityId}"
    }
  }
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `object` | `{}` | The widget configuration, below. |
| `objectData` | `object` | `null` | The object a detail page loaded, passed in by the widget grid. The record when `content` names neither `record` nor `load`. |

### `content`

- `record`: the record itself, when the host has it. Else `load`: `{ url, params? }`, a GET of the record. Else the detail page's `objectData`. A `@route.<param>` token in `load.url` is not filled in, because route tokens resolve only as a whole string.
- `files`: `[{ key, label, path }]`, the file ids of the record by dot-path. The first is shown first. A value that is not a positive whole number counts as no file.
- `findings`: `{ url, file?, param?, rowsPath?, labelField?, statusField?, keptValues?, rejectedValues?, link? }`. A GET with the file id of `file` (else the first file) as `param` (default `fileId`). The rows are at `rowsPath` (default `results`). `link` fills `{path}` placeholders from a row; a row without a value gets no link.
- Texts, all through the host translation: `switchLabel`, `openLabel`, `noFileText`, `findingsTitle`, `countsText` (with `{kept}` and `{rejected}`), `findingLinkLabel`, `loadErrorText`, `findingsErrorText`.
