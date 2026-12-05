# Proposal: held-navigation-retries-once

## Why

`holdUnmatchedNavigation()` (manifest-routes-follow-the-manifest) holds a hard load of a page that arrives late and then
sends the navigation to it. When another guard turns that pass away (dossiq's `permissionGuard` sends a reader who may
not open an admin page to the dashboard), the navigation that results still carries the unmatched location it started
from, so the hold guard sent it to the page again, for ever. Measured live on 1 Dec 2026 (NC 34, dossiq development on
nextcloud-vue 2.274.0, buildiq): a non-admin opening the address of a page an administrator added in buildiq with
`permission: admin` froze the tab; a bundled admin page redirected fine.

## What changes

- The hold guard sends a held address to its page once per navigation and remembers it; when that address comes back
  (another guard turned the pass away) it lets the navigation stand. This holds whether the other guard runs before or
  after the hold.
- Nothing changes for a held link whose page opens, a link whose page never arrives, or a navigation that matches a page.
