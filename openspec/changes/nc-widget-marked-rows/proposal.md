# Proposal: nc-widget-marked-rows

## Why
Boards draw the rows of a Nextcloud widget card (mail, recent files) as a straight coloured bar, a one-line title and a
grey meta line, without avatars or thumbnails. CnNcWidgetWidget can only draw the item icon, and a file thumbnail that
fails to load shows as a broken image.

## What
`content.itemLayout: 'marked'` on CnNcWidgetWidget: each item row drops its icon for a 4px bar (colour from
`--cn-nc-widget-item-mark-color`, default the primary colour), a 15px title with an ellipsis and a 13px grey subtitle,
rows ruled apart. The list comes from the items API (the native callback paints its own markup). Default: unchanged.
