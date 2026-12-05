# WIDGET_READER_LANGUAGE

The provide/inject key (`'cnWidgetReaderLanguage'`) a host uses to say which language a reader reads widget texts in. The provided value is `{ language, primary }`, or a ref or a function returning it.

```js
import { WIDGET_READER_LANGUAGE } from '@conduction/nextcloud-vue'

provide(WIDGET_READER_LANGUAGE, () => ({ language: 'en', primary: 'nl' }))
```

A renderer reads it with [`readWidgetReaderLanguage`](./read-widget-reader-language.md) and resolves its texts with [`resolveWidgetContent`](./resolve-widget-content.md). See [CnTranslatableTextField](../components/cn-translatable-text-field.md) for the editing side.
