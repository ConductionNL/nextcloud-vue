# toCnPage

Read a stored page into `cnPage` v1, the one page JSON every Conduction widget builder stores and moves (hydra change
`shared-page-editor-kit`, design D3):

```js
{ version: 1, columns: 12, widgets: [{ id, type, gridX, gridY, gridWidth, gridHeight, content, chrome? }] }
```

```js
import { fromCnPage, toCnPage } from '@conduction/nextcloud-vue'

const page = toCnPage(dashboard.placements, 'launchpad')
const portalWidgets = fromCnPage(page, 'manifest-v2')
```

## Formats

| Format | Type key | Settings key | Used by |
|--------|----------|--------------|---------|
| `launchpad` | `widgetId` | `content` | launchpad dashboard placements |
| `manifest-v2` | `widgetKey` (or `type`) | `props` | portaliq site pages, buildiq app pages |
| `cnPage` | `type` | `content` | the shared format |

Every key the shared JSON does not name stays on the widget, so `fromCnPage(toCnPage(x, f), f)` deep-equals `x`. The
input is an array of widgets or an object with `widgets` (and `columns`, default 12). An unknown format throws.

See [`fromCnPage`](./from-cn-page.md) and [`migrateCnPages`](./migrate-cn-pages.md).
