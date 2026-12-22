# index-page delta: filter-select-quick-filters-and-sort

## ADDED Requirements

### Requirement: A filter select can pick the quick filter or the order
An index page's `filterSelects` entry with `kind: 'quickFilters'` SHALL draw a select over the page's quick filters
that shows the quick filter in force and picks one; an entry with `kind: 'sort'` SHALL draw a select over its
declared orders that shows the order in force and sorts by one. Neither SHALL offer All. Entries without `kind` SHALL
behave as before.

#### Scenario: Status select mirrors the state tabs
- GIVEN quick filters Open (default) and Completed and `filterSelects: [{ kind: 'quickFilters', label: 'Status' }]`
- WHEN the page renders
- THEN the toolbar draws "Status:" with the options Open and Completed and Open chosen
- WHEN the reader chooses Completed
- THEN the Completed quick filter is in force and the list fetches with its filter

#### Scenario: Sort select applies an order
- GIVEN `filterSelects: [{ kind: 'sort', label: 'Sort', options: [{ value: 'deadline', label: 'Deadline' }, { value: 'newest', label: 'Newest', order: '-createdAt' }] }]` on a list sorted by deadline ascending
- WHEN the page renders
- THEN the toolbar draws "Sort:" with Deadline chosen and no All option
- WHEN the reader chooses Newest
- THEN the list sorts by createdAt descending and the select shows Newest

#### Scenario: A page without kind entries is unchanged
- GIVEN no `filterSelects` entry with a `kind`
- THEN the toolbar draws exactly what it drew before
