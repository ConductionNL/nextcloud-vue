# Pickers and a filter row drive an endpoint-backed widget

## Why

A page like Stackiq's GEMMA plate has pickers (organisation, view) and a state filter row. It cannot be
manifest config until the grouped-cards widget can be narrowed by a page choice (ConductionNL/stackiq#3734).

## What exists already

`CnWorkspaceFilterWidget` draws pickers fed by an `endpointSource` and chip rows, writes the choice to the
workspace (`writes`) and keeps it in the address (`urlKey`), and reads it back on load. A widget's
`endpointSource.params` and `url` resolve `@workspace.<key>`, and the widget reads again when it changes.
So pickers as parameters and the address are built.

## What changes

- `itemFilter` on `CnGroupedCardsWidget` (`{ value, path, all? }`): only the cards whose field at `path`
  equals the page choice in `value` are shown, on the cards already read, without a new request.

## Impact

`CnGroupedCardsWidget` only; opt-in, widget content is open so the schemas, validator and types accept the
key unchanged. Docs page `cn-grouped-cards-widget.md` gets a row and an example.
