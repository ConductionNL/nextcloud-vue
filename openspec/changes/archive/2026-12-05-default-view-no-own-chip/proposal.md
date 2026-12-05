# A default view the page ships puts no chip for its own filters

## Why

DqKamervragen (rijkshuisstijl) opens the Dossiq Kamervragen list through its menu entry, a view the page ships (`defaultSavedViews`, id `default:parliamentary-questions`). Live drew "Zaaktype: kamervragen", "Status verborgen in lijsten: false" and "Concept: false" on the Active line; the board draws none. `appliedSavedView` only knows the stored views, so the rule from applied-view-no-own-chip never saw a default view, and the filters a view locks (`overrides.lockedFilters`) were never counted as its own.

## What changes

- A computed `appliedDefaultView` finds the applied view among the page's default views.
- `activeFilterChips` treats that view like a stored one, and counts its `overrides.lockedFilters` as its own filters too.
- `appliedSavedView` and everything else that reads it are unchanged.
