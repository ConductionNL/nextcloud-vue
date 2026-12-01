import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnFilesCard.md'

# CnFilesCard

Compact files widget for the [pluggable integration registry](../integrations/registry.md). Fetches files attached to an OpenRegister object and renders the most recent entries inside a `CnDetailCard`. Surface-aware shell around the `files` integration: handles `user-dashboard`, `app-dashboard`, `detail-page`, and `single-entity` from a single component.

**Wraps**: CnDetailCard

## Try it

<Playground component="CnFilesCard" />

## Usage

```vue
<CnFilesCard
  :register="registerId"
  :schema="schemaId"
  :object-id="objectId"
  surface="detail-page"
  @show-all="openFilesTab" />
```

Pass pre-translated labels when your app handles i18n:

```vue
<CnFilesCard
  :register="reg"
  :schema="schema"
  :object-id="id"
  :no-files-label="t('myapp', 'No files attached yet')"
  :show-all-label="t('myapp', 'Show all')" />
```

## Opening through the host's own path

A host that must see every opening of a file (an audit, a watermark) names its view path in `viewUrl`, with `{register}`, `{schema}`, `{objectId}` and `{fileId}` placeholders. A file then opens only there, in a new tab; `CnFilesTab` takes the same prop and also drops the folder browser, the thumbnails and the actions that reach the stored file. From a manifest:

```json
{ "id": "agenda-files", "type": "integration", "integrationId": "files", "title": "Documents",
  "props": { "viewUrl": "/apps/decidiq/api/papers/{schema}/{objectId}/{fileId}/view" } }
```

## Files of related records

`related` (`{ schema, ids }`) lists, after the object's own files, the files stored on the records of `schema` (same register) that `ids` names, each file once. An expense claim shows its receipts' images this way. Add still attaches to the object itself; with a `viewUrl` a related file opens at its own record's path. Write it nested, so a record without related ids still shows its own files (a top-level token prop without a value holds the widget back):

```json
{ "id": "claim-receipt-files", "type": "integration", "integrationId": "files", "title": "Receipt evidence",
  "props": { "related": { "schema": "Receipt", "ids": "@object.receiptIds" } } }
```

## Display props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `title` | String | `''` | Override the card title (defaults to the translated label). |
| `maxDisplay` (`max-display`) | Number | `5` | Maximum rows to render. |
| `collapsible` | Boolean | `false` | Whether the card collapses. |
| `apiBase` (`api-base`) | String | `'/apps/openregister/api'` | Base API URL. |
| `addable` | Boolean | `false` | Show an add button in the card header that attaches picked files to the object. |
| `addLabel` (`add-label`) | String | "Add file" | Pre-translated label of the add button. |
| `related` | Object | `null` | `{ schema, ids }`: related records whose files are listed after the object's own. |

## Slots

| Slot | Description |
|------|-------------|
| `actions` | Header actions of the card, e.g. an Add button. Scope: `{ refresh }`, which reads the files again after the host added one. |

## Reference

## Opening a file

Each row is a button labelled with the file name; it opens a file through [`useFileOpener`](../utilities/composables/use-file-opener.md): the Nextcloud Viewer when it handles the type, otherwise an in-page [`CnFilePreview`](./cn-file-preview.md) for CSV, TSV, JSON, XML and text, otherwise the browser for PDF and images, otherwise the Files app. The preview carries Download and Open in Files.

<GeneratedRef />
