# CnSaveBlockDialog

Keep a widget, or a selection of widgets, as a block colleagues insert on other pages (hydra change
`shared-page-editor-kit`, board BqSaveBlock). The dialog asks the name, the slug and a category side by side, and a description, shows what the
block captures in the `summary` slot and emits `save` with `{ name, slug, description, category }`. The host writes
the block and reports problems back through `errors`. A saved block is offered in
[`CnWidgetPicker`](./cn-widget-picker.md) as a card of the kind Blocks.

## Import

```js
import { CnSaveBlockDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnSaveBlockDialog
  :open="selection !== null"
  :widget-count="selection.length"
  :initial-name="selection[0].title"
  :errors="errors"
  :saving="saving"
  @save="writeBlock"
  @close="selection = null">
  <template #summary>
    <p>{{ t('myapp', 'No records are captured, only the structure.') }}</p>
  </template>
</CnSaveBlockDialog>
```

The slug field starts as the name in kebab-case, at most 48 characters, accents removed, and follows the name until
the user types one; emptied, it follows the name again. What is emitted is always that kebab-case form.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the dialog is open. Opening starts from `initialName`. |
| `pageName` | `string` | `''` | The page the widgets come from, shown above the title. |
| `widgetCount` | `number` | `1` | How many widgets the block holds. |
| `initialName` | `string` | `''` | The name to start from. |
| `errors` | `string[]` | `[]` | Problems the host found on save, each shown as an alert. |
| `saving` | `boolean` | `false` | Whether the host is saving; Save is disabled meanwhile. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `save` | `{ name, slug, description, category }` | Save block. |
| `close` | none | Cancel, Escape or the close button. |

## Slots

| Slot | Props | Description |
|------|-------|-------------|
| `summary` | none | What the block captures. |
