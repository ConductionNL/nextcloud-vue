# Proposal: admin-settings-tab-in-fragment

## Why

Ruben decided on 29 Nov 2026 that every Conduction app's admin page uses CnAdminSettingsShell with tabs, and that
the open tab sits in the URL fragment (`/settings/admin/<app>#<id>`). launchpad does this today by passing
`tabQueryKey=""` and keeping the fragment itself in its AdminRoot (a `hashchange` listener, an `openTab` that writes
the hash). Every app adopting the pattern would have to copy those forty lines.

## What changes

- CnAdminSettingsShell takes `tabInFragment` (Boolean, default `false`). With it the shell reads the open tab from
  the fragment on mount, writes `#<id>` (no new history entry) when a tab is picked, and follows `hashchange` so
  Back, Forward and a link to `#<id>` open that tab.
- `tabQueryKey` is ignored while `tabInFragment` is on. `tabStorageKey` still fills in when the fragment names no
  tab. Sub-tabs keep `subTabQueryKey`.
- Without the prop nothing changes.
- The docs page gets a "The fleet admin page" section with the four-prop snippet apps copy.
