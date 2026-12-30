# CnDialogHeader

The dialog shell's header: an optional kicker, the title as an `h2`, a subtitle and the close button on the title's line. [`CnDialog`](./cn-dialog.md) renders it in both looks, so most dialogs never use it directly. Use it on its own only for a dialog or panel that cannot be built on `CnDialog` but should carry the same header.

The kicker is 13px / 600 muted text in the case it was written in; it is not a heading and not part of the dialog's name. The title is the dialog's accessible name: give it `titleId` and point the surrounding dialog's `aria-labelledby` at it (CnDialog does this itself).

## Import

```js
import { CnDialogHeader } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnDialogHeader
  :title="t('myapp', 'New appointment')"
  :kicker="t('myapp', 'Agenda')"
  :subtitle="t('myapp', 'Plan a conversation with the client.')"
  :no-close="saving"
  @close="$emit('close')" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | `string` | `''` | Dialog title. |
| `kicker` | `string` | `''` | Context line above the title, such as the dashboard's name. |
| `eyebrow` | `string` | `''` | Alias of `kicker`, read when `kicker` is empty. |
| `titleId` | `string` | `''` | Id of the title element, for the dialog's `aria-labelledby`. |
| `subtitle` | `string` | `''` | Sentence under the title. |
| `noClose` | `boolean` | `false` | Disable the close button (a loading dialog). |
| `closeLabel` | `string` | `'Close'` | Accessible name of the close button. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `close` | none | The close button was pressed. |

## More props

- `hideClose` (`boolean`): draws no close button at all, for a dialog that cannot be closed (#2636).
