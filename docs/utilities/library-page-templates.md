# LIBRARY_PAGE_TEMPLATES

The page templates the library ships, keyed by template id. A manifest's
`pageInstances[]` entry can name one by `templateRef` without declaring it in
its own `pageTemplates[]`. [`expandPageTemplates`](./expand-page-templates.md)
resolves such a reference against this map; a template the manifest declares
with the same id wins, so an app can still replace a library template.

```js
import { LIBRARY_PAGE_TEMPLATES } from '@conduction/nextcloud-vue'

Object.keys(LIBRARY_PAGE_TEMPLATES) // ['cn:organisation-detail']
```

`validateManifest` accepts a `templateRef` that names a library id.

| Id | Template | Doc |
|----|----------|-----|
| `cn:organisation-detail` | `organisationDetailTemplate` | [organisation-detail-template](./organisation-detail-template.md) |

The map is frozen. Library ids carry the `cn:` prefix so they never collide with
an app's own template ids.
