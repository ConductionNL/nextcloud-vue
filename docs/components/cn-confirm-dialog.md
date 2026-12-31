# CnConfirmDialog

Generic, verb-agnostic confirmation dialog (NcDialog-based) with the
two-phase **confirm → result** pattern. Unlike
[`CnDeleteDialog`](./cn-delete-dialog.md) it carries no delete-specific
copy or store coupling — the dialog performs **no operation itself**: it
emits `confirm`, the parent does the work, then reports the outcome back
via `setResult()` on a ref.

Used by [`CnWidgetObjectTable`](./cn-widget-object-table.md) to
confirm-gate declarative `object-op` actions (`delete` always;
`patch` / `create` on `confirm: true`), and reusable for any
confirm→do→report flow. Lives in its own file under `src/dialogs/` per
the modal-isolation rule.

## Import

```js
import { CnConfirmDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnConfirmDialog
  v-if="showConfirm"
  ref="confirmDialog"
  :dialog-title="t('myapp', 'Accept request')"
  :message="t('myapp', 'Accept this request?')"
  @confirm="onConfirm"
  @close="showConfirm = false" />
```

```js
// In methods:
async onConfirm() {
  const ok = await doTheThing()
  this.$refs.confirmDialog.setResult(ok ? { success: true } : { error: 'It failed' })
}
```

For a destructive operation pass `variant="error"` — the primary button
renders in the error style and the confirm-phase note card renders as a
warning:

```vue
<CnConfirmDialog
  variant="error"
  :dialog-title="t('myapp', 'Delete item')"
  :message="t('myapp', 'This cannot be undone.')"
  :confirm-label="t('myapp', 'Delete')"
  @confirm="onDeleteConfirm"
  @close="..." />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `dialogTitle` | `string` | `'Confirm action'` | Dialog header title. |
| `message` | `string` | `'Are you sure you want to continue?'` | Confirmation question shown in the confirm phase. |
| `variant` | `'primary'\|'danger'\|'error'\|'warning'\|'success'` | `'primary'` | Primary-button variant. `danger` (or `error`, read as it) marks the confirm as destructive: the confirm button takes the danger fill and Cancel gets the focus when the dialog opens, so Enter on open destroys nothing. |
| `kicker` | `string` | `''` | Context line above the title, such as the dashboard's name. Not part of the accessible name. |
| `confirmLabel` | `string` | `'Confirm'` | Primary button label. |
| `confirmIcon` | `string` | `''` | A CnIcon name drawn on the primary button (`DeleteOutline` for a delete). |
| `cancelLabel` | `string` | `'Cancel'` | Cancel button label (confirm phase). |
| `closeLabel` | `string` | `'Close'` | Close button label (result phase). |
| `successText` | `string` | `'Done.'` | Success message in the result phase. |
| `reasonLabel` | `string` | `''` | Label of a reason field in the confirm phase (a rejection's "Reason"). Empty shows no field. The entered text, trimmed, is sent with `confirm` as `{ reason }`. |
| `reasonRequired` | `boolean` | `false` | The reason must be filled in: Confirm stays disabled while the field is empty or blank. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `confirm` | — or `{ reason }` | The user confirmed; the parent performs the operation and calls `setResult()`. With a `reasonLabel`, the payload carries the entered reason. |
| `close` | — | The dialog should close (cancel, close button, or auto-close 2s after a success result). |

## Public methods

| Method | Description |
|--------|-------------|
| `setResult({ success?, error? })` | Report the operation outcome — flips the dialog into its result phase (success auto-closes after 2s; an error stays open). |

Between the confirm click and `setResult()`, Cancel is disabled, along with Esc and the close button. The operation is already running, so a cancel there would not stop it.

## Slots

| Slot | Description |
|------|-------------|
| `default` | Extra body content below the message in the confirm phase: a checkbox, a list or a note. Unused, the dialog renders as before. |

```vue
<CnConfirmDialog
  :dialog-title="t('myapp', 'Mark as read')"
  :message="t('myapp', 'Confirm that you have read this page.')"
  @confirm="onConfirm"
  @close="...">
  <NcCheckboxRadioSwitch v-model="alsoNotify">
    {{ t('myapp', 'Tell the author') }}
  </NcCheckboxRadioSwitch>
</CnConfirmDialog>
```

The `open` attribute and the `update:open` listener fall through to the dialog frame, as with `CnDialog`.
