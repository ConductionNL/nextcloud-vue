# Proposal: nc-widget-item-sort

## Why
A board lists mail newest first. The Mail app's dashboard items arrive in the order its search returns, which on a demo
stack put the oldest unread message on top.

## What
`content.itemSort: 'newest'` on CnNcWidgetWidget: the items sorted by the moment of their numeric `sinceId` (newest
first, items without one last, ties keep their order), before the limit. The list comes from the items API. Default:
the order the app sent, unchanged.
