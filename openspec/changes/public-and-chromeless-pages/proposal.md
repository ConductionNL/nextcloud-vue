# Public and chromeless pages

## Why

Ten pages in five apps (dossiq, learniq, keepiq, larpinq, shillinq) are still hand-built Vue because a manifest page cannot be opened by an anonymous visitor, and cannot own the whole window. `public-manifest-runtime` already lets `mountCnApp` boot a whole app at a public origin with a bearer credential; what is missing is the same inside a normal app, per page (nextcloud-vue#3770).

## What changes

- A page may declare `"public": true`. The shell draws it without app navigation, sidebar or companion, and its widgets read `#[PublicPage]` endpoints with the route token as bearer credential.
- A page may declare `"chrome": "none"`. The shell draws it over the whole window, without navigation, header or sidebar.
- A page may declare `"guard": true`. The shell keeps router navigation from leaving the page until the page releases it.
- The v1 and v2 manifest schemas, `validateManifest` and `manifest.d.ts` accept the three keys (schema 2.278.0).

The shell decides. No page or widget branches on the host.

## Out of scope

The conversion of the ten pages; each has its own story, blocked by #3770.
