# resolveWidgetContent

A copy of a widget's content with every translatable path resolved to a plain string for the reader, through [`resolveWidgetText`](./resolve-widget-text.md). Content without a language map is returned as it is, and the same content, paths and languages give the same object back, so a renderer can call it in a computed property.

```js
import { resolveWidgetContent, getTranslatablePaths } from '@conduction/nextcloud-vue'

const shown = resolveWidgetContent(content, getTranslatablePaths(type), language, primary)
```

| Argument | Type | Description |
|----------|------|-------------|
| `content` | `object` | The widget content. |
| `paths` | `string[]` | The translatable paths. |
| `language` | `string` | Optional. The reader's language. |
| `primaryLanguage` | `string` | Optional. The primary language. |

## Return value

| Type | Description |
|------|-------------|
| `object` | The resolved copy, or the content itself when there is nothing to resolve. |
