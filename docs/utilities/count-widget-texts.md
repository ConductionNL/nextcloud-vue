# countWidgetTexts

How many of a widget's texts are filled in one language, out of the texts that hold a value at all. The widget window's language switch shows it per language.

```js
import { countWidgetTexts, widgetTextLeaves } from '@conduction/nextcloud-vue'

const { filled, total } = countWidgetTexts(widgetTextLeaves(content, paths), 'en', 'nl')
```

| Argument | Type | Description |
|----------|------|-------------|
| `leaves` | `Array<unknown>` | The widget's text values, from [`widgetTextLeaves`](./widget-text-leaves.md). |
| `language` | `string` | The language counted. |
| `primaryLanguage` | `string` | The primary language. |

## Return value

| Type | Description |
|------|-------------|
| `{ filled: number, total: number }` | The texts filled in that language, and the texts with a value in any language. |
