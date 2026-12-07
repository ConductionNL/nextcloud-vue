# CnRemoveWidgetDialog

The one "Remove widget?" question of every Conduction widget builder (hydra change `shared-page-editor-kit`, board
LpRemoveWidget). It names the widget and the page, says that the removal is a change in the draft and how to get it
back, and for a container how many widgets go with it. Cancel and Remove (primary, red); for a container with something in it the button says "Remove with 6 tiles" and the note says how to keep them.

The dialog does no work: it emits `confirm` and the editor removes the placement from its draft.

## Import

```js
import { CnRemoveWidgetDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnRemoveWidgetDialog
  :open="removing !== null"
  :widget-name="removing.title"
  :page-name="dashboard.name"
  :kind="removing.type === 'container' ? 'container' : 'widget'"
  :children="removing.children.map((child) => child.title)"
  child-kind="tile"
  :restore-hint="t('myapp', 'Dashboard settings, tab Versions')"
  @confirm="removePlacement(removing.id)"
  @close="removing = null" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the question is shown. |
| `widgetName` | `string` | `''` | The widget's shown name. Empty: "This widget". |
| `pageName` | `string` | `''` | The page it leaves; also the kicker above the title. |
| `kind` | `'widget' \| 'tile' \| 'container'` | `'widget'` | What is removed; each has its own title and sentence. |
| `childCount` | `number` | `0` | For a container: how many widgets go with it (`children` counts when longer). |
| `children` | `string[]` | `[]` | For a container: the names of what it holds, listed under the question. |
| `childKind` | `'widget' \| 'tile'` | `'widget'` | For a container: what it holds, for the wording ("holds 6 tiles", "Remove with 6 tiles"). |
| `draft` | `boolean` | `true` | Whether Cancel in the edit bar can undo it. Off: "This is saved at once." |
| `restoreHint` | `string` | `''` | Where a saved version comes back from, named in the draft sentence. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `confirm` | none | The user chose Remove. |
| `close` | none | Cancel, Escape or the close button. |
