# getTranslatableContentPaths

The translatable content paths of a widget type: [`getTranslatablePaths`](./get-translatable-paths.md) without the chrome title ([`CHROME_TITLE_PATH`](./chrome-title-path.md)).

```js
import { getTranslatableContentPaths } from '@conduction/nextcloud-vue'

const paths = getTranslatableContentPaths(type)
```

| Argument | Type | Description |
|----------|------|-------------|
| `type` | `string` | The widget type. |

## Return value

| Type | Description |
|------|-------------|
| `string[]` | The content paths. |
