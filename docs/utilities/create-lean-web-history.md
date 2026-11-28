# createLeanWebHistory

vue-router's web history, without the forced style recalculation it pays when the reader leaves the page.

vue-router saves the window scroll position into `history.state` when the page becomes hidden (`pagehide` / `visibilitychange`). It reads `window.scrollX` and `window.scrollY` at that moment, while the style of the page being left is dirty, so the read forces a full restyle and layout (28-33 ms on a launchpad dashboard). The next page cannot commit until that has run. `createLeanWebHistory` keeps the same saved state, but takes the position from the window's `scroll` events, so leaving the page reads no layout.

```js
import { createLeanWebHistory } from '@conduction/nextcloud-vue'
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
	history: createLeanWebHistory(createWebHistory, '/index.php/apps/myapp'),
	routes,
})
```

The library does not depend on vue-router, so the host passes its own `createWebHistory`. [`mountCnApp`](mount-cn-app.md) already builds its history this way.

## Signature

| Parameter | Type | Description |
|-----------|------|-------------|
| `createWebHistory` | Function | vue-router's `createWebHistory`. |
| `base` | String | The router base, as for `createWebHistory`. |

Returns the router history. `destroy()` also removes the scroll and unload listeners this helper added.

## Behaviour

- On hide, `history.state.scroll` is the last position the window reported on a `scroll` event, or `{ left: 0, top: 0 }` when it has not scrolled (Nextcloud pages scroll inside their content area, so the window usually stays at 0,0).
- A `createWebHistory` that does not register one listener on both `pagehide` and `visibilitychange` (another vue-router shape) is returned unchanged.
- Without a window (SSR, tests without a DOM) it is `createWebHistory(base)`.

## Speed

Sandbox reference stack (nginx, php-fpm 8.3 + opcache, MariaDB 10.11, APCu, Redis; NC 34.0.6), launchpad Vandaag, upper bound with vue-router's listener removed, 6 interleaved rounds x 7 warm loads: next-page commit 183 -> 154 ms, first useful content 420-460 -> 384-420 ms.
