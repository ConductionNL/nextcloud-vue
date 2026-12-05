# asWidgetText

A stored widget text as a form reads it: a plain string or a language map stays as it is, anything else becomes the fallback.

```js
import { asWidgetText } from '@conduction/nextcloud-vue'

const title = asWidgetText(content.title)
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `unknown` | The stored value. |
| `fallback` | `string` | Optional. The value for anything that is not a text. Default `''`. |

## Return value

| Type | Description |
|------|-------------|
| `string \| object` | The text, or the fallback. |
