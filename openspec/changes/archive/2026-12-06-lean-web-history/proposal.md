# Proposal: lean-web-history

## Why

vue-router's web history saves the window scroll position into `history.state` when the page becomes hidden (its `pagehide` / `visibilitychange` listener). It reads `window.scrollX` and `window.scrollY` at that moment. The style of the page being left is dirty then, so the read forces a full restyle and layout: 28-33 ms on a launchpad dashboard (trace, sandbox reference stack, NC 34.0.6), between the response of the next page and its commit. Every Conduction app routes with vue-router, so every page left pays it before the next one can start.

Upper bound measured on launchpad Vandaag (demo user, 6 interleaved rounds x 7 warm loads): commit 183 -> 154 ms, first useful content 420-460 -> 384-420 ms, total ~1307 -> ~1190 ms median.

## What changes

- `createLeanWebHistory(createWebHistory, base)` in `src/utils/leanWebHistory.js`, exported from the barrel: vue-router's web history, with its unload listener replaced by one that writes the same `scroll` into `history.state` from the scroll position tracked on the window's `scroll` events. Leaving the page then reads no layout.
- `mountCnApp` builds its router history with it, so manifest apps get it without a change.

## Rollback

Revert the commit: the history is vue-router's own again.
