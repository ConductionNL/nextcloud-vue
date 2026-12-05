# widgetTextLeaves

Every value the given translatable paths reach in a widget's content. A path is a dot path where `[]` stands for every item of an array, such as `links[].label`.

```js
import { widgetTextLeaves, getTranslatablePaths } from '@conduction/nextcloud-vue'

const leaves = widgetTextLeaves(content, getTranslatablePaths(type))
```

| Argument | Type | Description |
|----------|------|-------------|
| `content` | `object` | The widget content. |
| `paths` | `string[]` | The translatable paths. |

## Return value

| Type | Description |
|------|-------------|
| `Array<unknown>` | The values found, in path order. Paths that do not exist are skipped. |

[`countWidgetTexts`](./count-widget-texts.md) counts these per language.
