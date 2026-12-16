# isLanguageMap

Whether a value is a language map: a plain object such as `{ nl: 'Welkom', en: 'Welcome' }`, not an array or `null`. A translatable widget text is either a plain string or a language map.

```js
import { isLanguageMap } from '@conduction/nextcloud-vue'

isLanguageMap({ nl: 'Welkom' }) // true
```

| Argument | Type | Description |
|----------|------|-------------|
| `value` | `unknown` | The value to test. |

## Return value

| Type | Description |
|------|-------------|
| `boolean` | `true` for a plain object. |
