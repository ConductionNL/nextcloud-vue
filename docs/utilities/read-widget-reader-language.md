# readWidgetReaderLanguage

Read what a host provided under [`WIDGET_READER_LANGUAGE`](./widget-reader-language.md): an object, a ref or a function returning `{ language, primary }`. The language defaults to the Nextcloud language of the session.

```js
import { readWidgetReaderLanguage, WIDGET_READER_LANGUAGE } from '@conduction/nextcloud-vue'

const { language, primary } = readWidgetReaderLanguage(inject(WIDGET_READER_LANGUAGE, null))
```

| Argument | Type | Description |
|----------|------|-------------|
| `provided` | `unknown` | The injected value, or `null` when nothing was provided. |

## Return value

| Type | Description |
|------|-------------|
| `{ language: string, primary: string }` | The reader's language and the primary language (`''` when not given). |
