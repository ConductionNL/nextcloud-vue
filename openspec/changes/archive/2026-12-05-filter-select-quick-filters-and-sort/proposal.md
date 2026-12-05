# Proposal: filter-select-quick-filters-and-sort

## Why
Board frankendesk/DqCases draws five controls in its toolbar row: the segment switch, then "Zaaktype: Alle",
"Status: Open" and "Sortering: Termijn" as bordered selects, then the search. `filterSelects` draws the first select
only: it sets a field filter. "Status: Open" names the state tab in force (Open, Waiting, Completed, All), and
"Sortering: Termijn" names the order, and the toolbar sort select was removed from CnIndexPage earlier.

## What changes
- A `filterSelects` entry may carry `kind` instead of `field`:
  - `{ kind: 'quickFilters', label? }` lists the page's quick filters by label and shows the one in force; a choice
    picks that quick filter, the same path as clicking its tab.
  - `{ kind: 'sort', label?, options: [{ value, label, order? }] }` lists the declared orders and shows the one in
    force (matched on the first key and direction); a choice sorts the list, the same path as a column head.
  - Neither offers All. Default labels: Status, Sort.
- Manifest schema 2.227.0: `kind` (enum quickFilters, sort), `order` on an option, an entry needs `field` or `kind`.

## Default
Entries without `kind` behave as before; a page without such entries is unchanged (zuiddrecht, kvk, every app).
