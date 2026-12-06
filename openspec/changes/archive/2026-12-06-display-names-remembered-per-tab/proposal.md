# Proposal: display-names-remembered-per-tab

## Summary

A user or group display name that a lookup found is remembered in the browser tab for five minutes, under the signed-in user, so the next page load names the same assignees and teams without asking core autocomplete again.

## Why

dossiq's Cases page ends in a fourth wave of requests after its list lands (PERF-HANDOFF perf-K1 2026-11-29T18:51:35Z): two colour reads (handled by nextcloud-vue#2514) and two core autocomplete reads, one for the Team column's group and one for the assignee's name. All four end together, so the page is complete only when the slowest of them is. The name caches lived only for one page load, so every reload asked again for the same handful of names.

## What changes

- `src/utils/rememberedNames.js`: `recallName(kind, id)`, `rememberName(kind, id, label)`, `forgetRememberedNames()`, kept in `sessionStorage` under `cn-display-names:<uid>`, five minutes per name, at most 500 names.
- `resolveNextcloudUser`, `primeNextcloudUser`, `userDisplayName`, `primeUserDisplayName`, `groupDisplayName`, `loadGroupDisplayName` and `primeGroupDisplayName` answer a remembered name without a request, and remember what a lookup finds.
- Only found names are kept: a uid or gid that fell back to itself is asked for again on the next load. Storage that is missing, full or blocked changes nothing.
- The "settled lookup is forgotten" rule of `detail-page-record-read-once` now applies to lookups that found nothing; a found name is answered from the tab's memory until it expires.

## Trade-off

A user or group renamed in Nextcloud shows its old name in a tab that looked it up for at most five more minutes. Names are kept per signed-in user and per tab (session storage), never shared between users or sent anywhere.
