# migrateCnPages

Migrate stored pages to `cnPage` v1 without breaking one (hydra change `shared-page-editor-kit`). A dry run, the
default, changes nothing and reports per page what it would write and every problem it found; a page with a problem
(a widget without a type, a duplicate id, a widget outside the columns) is never written.

```js
import { migrateCnPages } from '@conduction/nextcloud-vue'

const dry = migrateCnPages(storedPages, 'launchpad')
// → { dryRun: true, pages: [{ id: 'home', ok: true, problems: [], widgets: 7, page: null }, …] }

const real = migrateCnPages(storedPages, 'launchpad', { dryRun: false })
// pages[i].page holds the cnPage to store when ok
```

## Parameters

| Name | Type | Description |
|------|------|-------------|
| `pages` | `Array<{ id, widgets, columns? }>` | The stored pages. |
| `format` | `string` | Their format, as [`toCnPage`](./to-cn-page.md) names it. |
| `options.dryRun` | `boolean` | Default `true`. `false` fills `page` for every sound page. |
