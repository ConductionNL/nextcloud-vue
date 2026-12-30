# CnPageHistoryDialog

The saved versions of a page, newest first, with who saved each and when, in every Conduction widget builder (hydra
change `shared-page-editor-kit`, shared dialogs; from portaliq's PageHistoryDialog). The dialog reads the history each
time it opens through the host's `load` function. Restoring writes nothing here: it emits `restore` with the version
and the editor puts it in its draft, so the page changes only on Save or Publish.

## Import

```js
import { CnPageHistoryDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnPageHistoryDialog
  :open="historyOpen"
  :page-name="page.title"
  :load="() => api.versions(pageId)"
  @restore="putInDraft"
  @close="historyOpen = false" />
```

A version is `{ id, savedAt, by, restorable }`; `restorable: false` shows why it cannot be restored instead of the
button.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the dialog is open; each opening reads the history again. |
| `pageName` | `string` | `''` | The page, shown above the title. |
| `load` | `Function` | required | `() => Promise<version[]>`, newest first. A rejection shows "The history could not be loaded." |
| `busy` | `boolean` | `false` | Whether the editor is writing; Restore is disabled meanwhile. |
| `published` | `boolean` | `false` | Speak of published versions ("Published on \{date} by \{name}") instead of saved ones, for a page whose history is its publications (portaliq). A version may then carry `publishedAt` instead of `savedAt`. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `restore` | the version | Restore this version. |
| `close` | none | Close, Escape or the close button. |
