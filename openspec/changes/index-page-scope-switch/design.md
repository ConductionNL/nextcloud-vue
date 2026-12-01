# Design: index-page-scope-switch

- One axis per concept: quick filters stay the state tabs; `scopeFilters` is the owner axis. A page without
  `scopeFilters` renders and fetches exactly as before (the prop defaults to null and adds nothing to the query).
- Merge order in the fetch: `filter` (locked page filter), then the scope entry, then the quick-filter tab, then the
  reader's active filters. A tab filter on the same key as the scope wins, as a tab wins over `filter` today.
- Counts: the quick-filter tab counts are taken with the scope entry merged in, so "Open 5" counts the reader's open
  cases while Mijn zaken is pressed.
- Look: a segmented group drawn with theme variables (border `--color-border-maxcontrast`, pressed fill
  `--color-primary-element-light`, radius `--border-radius-element`), so a token set restyles it.
- Route: `_scope=<index>`; an out-of-range or missing value falls back to the `default` entry, else the first.
