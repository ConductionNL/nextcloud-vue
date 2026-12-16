# WIDGET_TEXT_LANGUAGE

The provide/inject key (`'cnWidgetTextLanguage'`) the widget window uses to tell its text fields which language they edit. The provided value is a computed ref of `{ active, primary, available }`.

```js
import { WIDGET_TEXT_LANGUAGE } from '@conduction/nextcloud-vue'

const textLanguage = inject(WIDGET_TEXT_LANGUAGE, null)
```

[CnTranslatableTextField](../components/cn-translatable-text-field.md) injects it to read and write the active language with [`widgetTextIn`](./widget-text-in.md) and [`setWidgetText`](./set-widget-text.md).
