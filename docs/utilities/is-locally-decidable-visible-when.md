# isLocallyDecidableVisibleWhen

Whether [evaluateVisibleWhenLocal](evaluate-visible-when-local.md) can decide a condition: `true` when every leaf is a local `field`, `appInstalled` or `readerGroups` check, `false` as soon as one names an `endpoint` or a `source`.

```js
import { isLocallyDecidableVisibleWhen } from '@conduction/nextcloud-vue'

isLocallyDecidableVisibleWhen({ field: 'status', op: 'eq', value: 'open' }) // true
isLocallyDecidableVisibleWhen({ endpoint: '/api/cases/1/terms', field: 'late' }) // false
```

`fieldsFromSchema` uses it to drop a schema condition that would make the form call a URL: a schema is data, so only local conditions are read from it. A surface that had no gate before uses it to skip a condition it cannot decide, instead of hiding the element.
