# mapWidgetTexts

A copy of a widget's content with every value at the given paths transformed. Only the objects along a changed path are copied, and the content itself is returned when nothing changed.

```js
import { mapWidgetTexts, trimWidgetText } from '@conduction/nextcloud-vue'

const saved = mapWidgetTexts(content, paths, trimWidgetText)
```

| Argument | Type | Description |
|----------|------|-------------|
| `content` | `object` | The widget content. |
| `paths` | `string[]` | The paths; `[]` stands for every item of an array, such as `links[].label`. |
| `fn` | `(leaf: unknown) => unknown` | The transform for each value found. |

## Return value

| Type | Description |
|------|-------------|
| `object` | The transformed copy, or the content itself. |
