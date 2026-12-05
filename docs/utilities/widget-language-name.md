# widgetLanguageName

The name of a language in the session's language, such as "Dutch" or "Nederlands", with a capital first letter. The widget window's language switch uses it for its labels.

```js
import { widgetLanguageName } from '@conduction/nextcloud-vue'

widgetLanguageName('nl_NL') // 'Dutch' in an English session
```

| Argument | Type | Description |
|----------|------|-------------|
| `code` | `string` | A language code. |

## Return value

| Type | Description |
|------|-------------|
| `string` | The name; the base code when the browser cannot name it, `''` for an empty code. |
