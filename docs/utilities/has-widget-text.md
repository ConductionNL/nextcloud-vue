# hasWidgetText

Whether a widget text holds anything in any language. A form uses it for its required check.

```js
import { hasWidgetText } from '@conduction/nextcloud-vue'

hasWidgetText({ en: 'Welcome' }) // true
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `string \| object` | A plain string or a language map. |

## Return value

| Type | Description |
|------|-------------|
| `boolean` | `true` when some language has a non-blank text. |
