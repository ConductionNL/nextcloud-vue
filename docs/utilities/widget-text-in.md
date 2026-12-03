# widgetTextIn

The value of one language only, without falling back to another. A plain string counts as the primary language's value. The widget window uses it to show what a text field holds in the language being edited.

```js
import { widgetTextIn } from '@conduction/nextcloud-vue'

widgetTextIn({ nl: 'Welkom' }, 'en', 'nl') // ''
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `string \| object` | A plain string or a language map. |
| `language` | `string` | The language asked for. |
| `primaryLanguage` | `string` | The primary language. |

## Return value

| Type | Description |
|------|-------------|
| `string` | That language's text, or `''`. |

For the text a reader sees, with fallback, use [`resolveWidgetText`](./resolve-widget-text.md).
