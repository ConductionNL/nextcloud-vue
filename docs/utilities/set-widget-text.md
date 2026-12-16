# setWidgetText

The value with one language's text written. The primary language of a plain string stays a plain string; writing a second language turns it into a language map; emptying the last other language turns it back into a plain string.

```js
import { setWidgetText } from '@conduction/nextcloud-vue'

setWidgetText('Welkom', 'en', 'nl', 'Welcome') // { nl: 'Welkom', en: 'Welcome' }
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `string \| object` | The current value. |
| `language` | `string` | The language written. |
| `primaryLanguage` | `string` | The primary language. |
| `text` | `string` | The new text; `''` removes that language. |

## Return value

| Type | Description |
|------|-------------|
| `string \| object` | The new value. |
