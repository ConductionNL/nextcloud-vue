# baseLanguage

The base language of a language code: `nl_NL` and `nl-BE` become `nl`. Every widget-text helper compares languages by their base code.

```js
import { baseLanguage } from '@conduction/nextcloud-vue'

baseLanguage('nl_NL') // 'nl'
```

| Argument | Type | Description |
|----------|------|-------------|
| `code` | `unknown` | A language code. |

## Return value

| Type | Description |
|------|-------------|
| `string` | The lower-case base code, or `''` for anything that is not a non-empty string. |
