# One category filter narrows every store section

## Why

Buildiq's Templates page is now a store page with sections (ConductionNL/buildiq#2876). The old gallery let a maker pick a category and see only the templates in it. `CnStoreSection` already takes a `category` and reports the categories of its items after each read, but `CnStorePage` never offered a filter or passed a choice to its sections, so the Templates page lost that function.

## What changes

- `CnStorePage` collects the categories the sections report and, once there is at least one, shows a "Filter by category" select next to the search.
- The chosen category is passed to every section, so each narrows its cards to it. Clearing the select shows all cards again.
- A chosen category stays among the options while a search leaves no item in it, so the choice can still be seen and cleared.

Builds on `store-page-sections` (ConductionNL/nextcloud-vue#3846).
