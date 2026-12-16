# trimWidgetText

A widget text trimmed in every language. Entries that are empty after trimming are dropped, and `''` is returned when nothing is left. A form calls it before it saves.

```js
import { trimWidgetText } from '@conduction/nextcloud-vue'

trimWidgetText({ nl: ' Welkom ', en: ' ' }) // { nl: 'Welkom' }
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `string \| object` | A plain string or a language map. |

## Return value

| Type | Description |
|------|-------------|
| `string \| object` | The trimmed string or map, or `''`. |
