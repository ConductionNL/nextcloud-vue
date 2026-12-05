# evaluateVisibleWhenLocal

Decide a local `visibleWhen` condition against a plain data object, synchronously and without a request. It is the predicate both forms use: `CnFormPage` for its fields, and `CnFormDialog` for every `{ field, op, value }` condition, including the ones `fieldsFromSchema` reads from `x-openregister-visible-when` and `x-openregister-required-when`.

```js
import { evaluateVisibleWhenLocal } from '@conduction/nextcloud-vue'

evaluateVisibleWhenLocal({ field: 'requestType', op: 'eq', value: 'Klacht' }, { requestType: 'Klacht' }) // true
```

| Argument | Meaning |
|----------|---------|
| `cond` | `{ field, op?, value? }`, or `{ all: [...] }` / `{ any: [...] }`. No condition is `true`. |
| `data` | The record `field` dot-paths into, such as the form data. |

A malformed condition, or one naming an `endpoint` or a `source`, reads `false`. Check [isLocallyDecidableVisibleWhen](is-locally-decidable-visible-when.md) first when an undecidable condition should not hide anything. The operators and the remote modes are in [visibleWhen](visible-when.md).
