---
kind: code
---

# Proposal: user-preferences-from-initial-state

## Summary

Every page of a manifest app reads each user preference it needs with its own
`GET /apps/{appId}/api/preferences/{key}`. A dossiq Cases load sends five of
them (`cn_saved_view_menu`, `walkthrough_completed_version` and its
`-progress` twin, `cn_manual_order_Cases`, `columns.Cases`); each is a full
Nextcloud request of ~40 ms of bootstrap for ~1 ms of work, inside the boot
burst where the page's own list read waits for a PHP worker and a core.

A page MAY carry the user's preferences of the app in its initial state
(`user_preferences`: an object of every set key and its stored value). Then
`readUserPreference` (and so `useUserPreferences().read`, the saved-view menu,
manual row order, personal columns, page views, dashboard layouts) and the
walkthrough loaders take the value from it and make no request. A key the
snapshot does not hold is unset. Each key is taken from the snapshot once per
page; a later read, or a read after a write of that key, asks the endpoint as
before.

An app that carries nothing behaves as before.
