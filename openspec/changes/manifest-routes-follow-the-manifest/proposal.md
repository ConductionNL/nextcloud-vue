---
kind: code
---

# Proposal: manifest-routes-follow-the-manifest

## Summary

An app builds its router from the bundled manifest, but the manifest it renders can grow after boot: an administrator's saved page edits (a buildiq delta) can add a page. Such a page has no route, so its menu entry and any deep link to it end on the catch-all. Pipelinq avoids this by holding the mount until the edits load; dossiq mounts first (speed rule) and has no route for an added page.

Two small helpers make this generic, so every fleet app gets it the same way:

- `syncManifestRoutes(router, manifest, options)` adds the route records (from `buildManifestRoutes()`, same options) of pages the router does not have yet.
- `holdUnmatchedNavigation(router, ready)` lets a navigation that matched only the catch-all wait until `ready` settles, then tries the address again, so a hard load of an added page lands on it without delaying the mount.

## Scope

- `src/utils/syncManifestRoutes.js` (new), exported from `src/index.js`.
- Tests: `tests/utils/syncManifestRoutes.spec.js` against a real vue-router.
- Out of scope: removing routes of pages an edit removed (the router may be on one; the page renderer already shows nothing for a page that is gone).
