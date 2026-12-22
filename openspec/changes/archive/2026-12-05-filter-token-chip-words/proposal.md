# Proposal: filter-token-chip-words

## Summary

An active filter chip whose value is a token (`@me`, `@myTeam`) or an operator (`IS NULL`, `IS NOT NULL`) says it in words and never looks the value up as a user or group.

## Why

dossiq's Cases page filters on `assignee: IS NULL` and `assignedGroup: @myTeam`. `CnIndexPage.activeFilterValueLabel` sent both values to the user and group name lookups, so every load asked `core/autocomplete/get?search=IS NULL`, `?search=@myTeam` and `cloud/groups?search=@myTeam`: three requests beside the list read that can never name anyone, and a chip that could read "IS NULL". The group-name watcher already skipped `@` values; the label did not.

## What changes

- `@me` reads "me", `@myTeam` "my team", `IS NULL` "not set", `IS NOT NULL` "set" (existing `nextcloud-vue` strings).
- Any other `@` token on a user or group filter keeps its text and is not looked up.
- A page's own `filterLabels` value still wins.
