# An object list can show its first page only (content.pager false)

## Why
Board kvk/Dashboard draws "Vragen van het KCC" as a few rows with a header link to the rest and no pager. compdiff
flags the live pager as an extra component. Other short lists on a start page want the same.

## What changes
CnObjectListWidget `content.pager: false`: no pager and no "+N more" line; the list shows its first page
(`content.limit` rows, clipped to the cell). Default unchanged (pager when there is more than one page).
