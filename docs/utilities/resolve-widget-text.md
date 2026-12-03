# resolveWidgetText

The text a reader sees for one translatable widget text: the entry for the reader's language, else the primary language's entry, else the first non-empty entry, else `''`. A plain string is returned as it is.

```js
import { resolveWidgetText } from '@conduction/nextcloud-vue'

resolveWidgetText({ nl: 'Welkom', en: 'Welcome' }, 'en', 'nl') // 'Welcome'
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `string \| object` | A plain string or a language map. |
| `language` | `string` | Optional. The reader's language; any code, compared by its [base language](./base-language.md). |
| `primaryLanguage` | `string` | Optional. The dashboard's primary language. |

## Return value

| Type | Description |
|------|-------------|
| `string` | The resolved text, or `''` when there is none. |

To resolve every text of a widget's content at once, use [`resolveWidgetContent`](./resolve-widget-content.md).
