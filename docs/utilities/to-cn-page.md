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
| `manifest-dashboard` | definition `type` | definition `content` | a manifest `type: dashboard` config `{ widgets, layout }` (buildiq v1 dashboards, `CnDashboardPage` props) |
| `cnPage` | `type` | `content` | the shared format |

Every key the shared JSON does not name stays on the widget, so `fromCnPage(toCnPage(x, f), f)` deep-equals `x`. The
input is an array of widgets or an object with `widgets` (and `columns`, default 12). An unknown format throws.

See [`fromCnPage`](./from-cn-page.md) and [`migrateCnPages`](./migrate-cn-pages.md).

### `manifest-dashboard`

The config holds widget definitions (`{ id, title, type, content?, props?, dataSource? }`) and layout items
(`{ id, widgetId, gridX, gridY, gridWidth, gridHeight, showTitle? }`) joined by `widgetId`. `toCnPage` makes one widget per
layout item, carrying its definition's keys; a definition no item places is kept and written back after the placed ones.
`fromCnPage(page, 'manifest-dashboard')` returns `{ widgets, layout }`, and `fromCnPage(toCnPage(config, f), f)` equals
`config`. A widget added in the editor is written as a new definition plus a layout item with the same id.

