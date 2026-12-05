# Proposal: detail-card-folds

## Why

dossiq's case page moves the case's task list into the side column when buildiq's page layout says so, and buildiq can
serve that panel `collapsed` (REQ-BQTP-003, dossiq competitor-parity-2026-09 task 15.2). dossiq puts
`collapsible: true` and `collapsed: true` on the side card, but CnDetailPage draws every card open: the detail widget
host never hands those two keys to the card it draws, although CnWidgetWrapper can already fold to its header
(widget-collapsible-section).

## What changes

- A detail-page widget drawn as a card (`chrome: "card"`: the body grid and the side column) whose definition says
  `collapsible: true` draws CnWidgetWrapper's fold chevron. `collapsed: true` draws it folded at first. The host keeps
  the fold for the visit; a new definition with another `collapsed` resets it.
- A bare widget (a tab panel) has no card to fold, so it ignores both keys. A widget without `collapsible` is drawn as
  before.
- No schema change: widget definitions are open objects.
