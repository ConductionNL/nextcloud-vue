# A saved view can turn off header filters and the built-in row actions; the column chooser leads the header buttons

## Why
Board frankendesk/DqCases draws its case list without a filter button on the column heads and without a row actions
column, and its header buttons read Kolommen, Exporteren, Nieuwe zaak. The case list's other views keep both, so the
choice belongs to the view, but a view could only override `showViewAction` and `actions`: the Edit, Copy and Delete
built-ins and `headerFilters` stayed on. Under the board look the header buttons are ranked, and the column chooser
(`action: "columns"`, #2819) ranked after Export.

## What changes
- `SAVED_VIEW_CONFIG_KEYS` adds `showEditAction`, `showCopyAction`, `showDeleteAction` and `headerFilters`, each passed
  through as the CnIndexPage prop of that name while the view is active.
- `orderedHeaderButtons` ranks a `columns` button first under the board look (before Export). Without the board look the
  declared order stays; a page without a columns button is unchanged.
