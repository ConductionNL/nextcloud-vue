# nc-widget-initials-icons

## Why
Boards draw the rows of a Nextcloud widget (unread mail) with a square tile holding the sender's initials. CnNcWidgetWidget
can only show the item's icon, which for mail is the server's round, coloured letter avatar.

## What changes
- `content.itemIcon: 'initials'` on CnNcWidgetWidget draws a tile with the initials of each item's title instead of the
  icon or avatar image, styled by `--cn-nc-widget-initials-*` variables. The list then comes from the items API.
- Without the option nothing changes.

## Impact
CnNcWidgetWidget only; opt-in, neutral for every existing placement.
