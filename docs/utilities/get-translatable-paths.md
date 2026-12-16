# getTranslatablePaths

The translatable paths of a widget type: the `translatable` paths its [registry entry](./dashboard-widget-registry.md) declares, plus [`CHROME_TITLE_PATH`](./chrome-title-path.md) for a type that has chrome (not `noChrome`).

```js
import { getTranslatablePaths } from '@conduction/nextcloud-vue'

const paths = getTranslatablePaths(type)
```

| Argument | Type | Description |
|----------|------|-------------|
| `type` | `string` | The widget type. |

## Return value

| Type | Description |
|------|-------------|
| `string[]` | The paths; an unknown type gives only the chrome title path. |

For the content paths without the title, use [`getTranslatableContentPaths`](./get-translatable-content-paths.md).
