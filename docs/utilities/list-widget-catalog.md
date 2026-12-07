# listWidgetCatalog

The widget catalog for [`CnWidgetPickerModal`](../components/cn-widget-picker-modal.md): one card descriptor per
registered type the surface allows, in registration order (hydra change `shared-page-editor-kit`).

```js
import { listWidgetCatalog } from '@conduction/nextcloud-vue'

const items = listWidgetCatalog('app-dashboard')
// → [{ type: 'text', name: 'Text', description: '', icon: 'Text', category: 'widgets', defaultSize: { w: 4, h: 3 }, source: 'registry' }, …]
```

## Parameters

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `surface` | `string` | `'app-dashboard'` | The surface key, as [`listWidgetTypes`](./list-widget-types.md) uses it. |
| `options.userAddableOnly` | `boolean` | `false` | Only the types a user may add themselves (`userAddable: true`). |

A registry entry may declare `category` (default `widgets`), `description` and `defaultSize` (default `{ w: 4, h: 3 }`)
for its card. An app adds its own items in the same shape.
