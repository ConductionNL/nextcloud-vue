# CnResetLayoutDialog

The question before a page goes back to the layout of a role or the app's default, in every Conduction widget builder
(hydra change `shared-page-editor-kit`, shared dialogs). It names where the layout comes from and that the user's own
changes go; it emits `confirm` and the editor loads that layout into its draft.

## Import

```js
import { CnResetLayoutDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnResetLayoutDialog :open="asking" :source-name="roleName" @confirm="loadRoleLayout" @close="asking = false" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the question is shown. |
| `pageName` | `string` | `''` | The page, shown above the title. |
| `sourceName` | `string` | `''` | Where the layout comes from, such as a role's name. Empty: the default layout. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `confirm` | none | Reset. |
| `close` | none | Cancel, Escape or the close button. |
