---
kind: code
---

# Proposal: saved-view-count-values

## Summary

A saved view may bring its own count line (`overrides.countText`), but not the named values that line refers to:
`countValues` is not among the keys a view may override, so `savedViewOverrides` drops it and a line such as
"{open} open cases, {dueToday} with a deadline today." cannot fill. Dossiq's La Frankendesk case list (board
frankendesk/DqCases) is such a view. `countValues` joins the override keys and the manifest schema.

## Scope

- `SAVED_VIEW_CONFIG_KEYS` gains `countValues`; the manifest schema's `defaultSavedViews[].overrides` accepts it.
- A view without `countValues` keeps the page's values, as before.
