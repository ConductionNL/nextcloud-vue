# The index header can draw a text button and a column chooser

## Why
Board DqCases (La Frankendesk v2) draws three buttons beside the case list's title: "Kolommen" and
"Exporteren" as text buttons in the link colour (no fill, no border) and "Nieuwe zaak" as the primary.
`headerButtons` only knows `primary` and `secondary`, and the column chooser lives in the table head,
so a page cannot draw that header.

## What changes
- `headerButtons[].variant` accepts `tertiary` (NcButton's text button). `primary` and `secondary`
  stay; anything else stays `secondary`.
- `headerButtons[].action: "columns"` draws the column chooser as a labelled menu beside the title:
  one checkbox per governed column, through the same path as the sidebar and the table-head menu.
  Label "Columns" and the ViewColumnOutline icon unless the button names its own; not drawn when the
  page has no governed columns.

Generic: any index page (and any saved view, as `headerButtons` is an override key) can use both.
Nothing changes for a page that does not name them.
