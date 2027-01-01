# The grouped-cards widget opens a detail panel per card and downloads what it shows

## Why

A page like Stackiq's GEMMA plate keeps a side panel per component and a CSV export of the shown
components. Today the grouped-cards widget has neither, so that page cannot be manifest config
(ConductionNL/stackiq#3734).

## What changes

- `detail` on the widget config: an endpoint per item, with the item's id in its path. Opening a card
  shows a side panel with the fields the block declares from that endpoint's answer; closing it returns
  focus to the card.
- `download` on the widget config: a CSV of the shown items (the declared columns, the current filter
  applied) under the declared file name.
- `truncatedPath` and `truncatedText`: an answer that says it was cut short makes the widget warn that
  not every item is shown.

## Impact

`CnGroupedCardsWidget` only. All keys are opt-in; widget content is open, so the manifest schema needs no
new key list, and a widget without them draws as before. Docs page `cn-grouped-cards-widget.md`.

## Progress

The truncation warning is built and tested first (story ConductionNL/nextcloud-vue#3966); the detail panel
and the download follow in later commits on the same story.
