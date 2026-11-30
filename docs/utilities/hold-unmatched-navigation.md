# holdUnmatchedNavigation

Lets a navigation that matched only the catch-all route wait until late pages have their routes, then sends it to the address it asked for.

Use it with [`syncManifestRoutes`](./sync-manifest-routes.md) when the app mounts before an administrator's saved edits have loaded: a hard load of a page those edits add would otherwise fall to the catch-all and land on the dashboard.

## Usage

```js
import { holdUnmatchedNavigation } from '@conduction/nextcloud-vue'

holdUnmatchedNavigation(router, savedEditsLoaded.then(() => syncManifestRoutes(router, edited(), options)))
```

## Behaviour

- Installs a `beforeEach` guard. A navigation that matches a page is never held.
- A navigation that matched only a catch-all (directly, or through its redirect) waits for `ready`, then goes to the address it asked for when that now resolves to a page; otherwise the catch-all stands.
- A rejected `ready` counts as settled. After that the guard applies the same check without waiting, so an address that gains a page later opens it.
- Returns a function that removes the guard.
