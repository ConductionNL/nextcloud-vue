# Proposal: index-page-filter-selects

## Why
Board frankendesk/DqCases draws a filter row before the search: the segment switch, then "Zaaktype: Alle" and
"Status: Open" as selects that narrow the list on one field. CnIndexPage has the segment switch (`segmentFilters`),
a pill strip on one field (`filterStrip`) and the board view's narrowing select, but no select on a field in the
list views' toolbar.

## What changes
- New opt-in prop `filterSelects` (manifest `config.filterSelects`, also in saved views):
  `[{ field, label?, allLabel?, options?, source? }]`. Each draws "<label>: All" as one bordered control in the
  toolbar's `before-search` slot, after the segment switch. A choice sets the page filter on its field (the same
  path the side panel and filter strip use, so it shows among the active filters and clears with them).
- Options: the declared ones, else the field's schema enum, else the records the field references (`source`, else
  the property's `$ref`) by `labelField` (default `title`), sorted by label, read once per page.
- Style hooks `--cn-filter-select-radius` and `--cn-filter-select-border`; colours from Nextcloud variables.
- Manifest schema 2.215.0.

## Default
`null`: nothing is drawn and nothing is fetched, so every existing page (zuiddrecht, kvk) is unchanged.
