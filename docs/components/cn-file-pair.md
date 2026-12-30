# CnFilePair

Two (or more) files of one record, one shown at a time, with the findings of one of them. Registered as the `file-pair` widget type for detail pages.

It was made for reviewing a redacted document: switch between the redacted copy and the original, open either in the viewer, and see what was found in the redacted copy with its kept and rejected counts. It names no procedure: the record, the file fields and the findings endpoint come from `content`.

## Usage

```json
{
  "type": "file-pair",
  "content": {
    "load": { "url": "/apps/openregister/api/objects/woo/assessment/@route.docId" },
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

### `content`

- `load`: `{ url, params? }`, a GET of the record. Or `record`, the record itself, when the host has it.
- `files`: `[{ key, label, path }]`, the file ids of the record by dot-path. The first is shown first. A value that is not a positive whole number counts as no file.
- `findings`: `{ url, file?, param?, rowsPath?, labelField?, statusField?, keptValues?, rejectedValues?, link? }`. A GET with the file id of `file` (else the first file) as `param` (default `fileId`). The rows are at `rowsPath` (default `results`). `link` fills `{path}` placeholders from a row; a row without a value gets no link.
- Texts, all through the host translation: `switchLabel`, `openLabel`, `noFileText`, `findingsTitle`, `countsText` (with `{kept}` and `{rejected}`), `findingLinkLabel`, `loadErrorText`, `findingsErrorText`.
