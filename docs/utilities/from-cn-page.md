# fromCnPage

Write a `cnPage` v1 back into a stored format: the widget array in that format's keys (`launchpad`, `manifest-v2` or
`cnPage`). The inverse of [`toCnPage`](./to-cn-page.md); a round trip in the same format is lossless.

```js
import { fromCnPage } from '@conduction/nextcloud-vue'

const placements = fromCnPage(page, 'launchpad')
```
