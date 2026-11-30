# syncManifestRoutes

Adds the routes of manifest pages a running router does not have yet.

An app builds its router from the bundled manifest, but the manifest it renders can grow after boot: an administrator's saved page edits (a buildiq delta) can add a page. Call `syncManifestRoutes` with the edited manifest and the options the router was built with, and the new pages get routes.

## Usage

```js
import { buildManifestRoutes, holdUnmatchedNavigation, syncManifestRoutes } from '@conduction/nextcloud-vue'

const options = { component: RoutePageRenderer, decorate: addPermissionMeta }
const router = createRouter({ history, routes: [...buildManifestRoutes(bundled, options), catchAll] })

const ready = loadSavedEdits().then((edited) => syncManifestRoutes(router, edited, options))
holdUnmatchedNavigation(router, ready)
```

## Behaviour

- Records come from [`buildManifestRoutes`](./build-manifest-routes.md) with the same options, so a late page gets the same component, props and `decorate` meta.
- A record whose name the router already has is left alone. Calling it again with the same manifest adds nothing.
- Routes of pages that left the manifest are kept: the router may be on one of them.
- Returns the names of the records it added.

See also [`holdUnmatchedNavigation`](./hold-unmatched-navigation.md), which lets a hard load of a late page wait for its route.
