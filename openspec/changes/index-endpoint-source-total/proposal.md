# An endpoint index reports its total

## Why

CnIndexPage gives a named source's `total()` to its count line
("{shown} of {total}", or the page's `countText`) and to the pager, which also
draws the page's `footerNote`. The endpoint source (`entitySource:
"endpoint"`) had no `total()`, so a list over an app endpoint showed neither:
portaliq's Portals list, narrowed for a portal's own administrators through
`/api/portal-admin/portals` (operate-portals-per-organisation T12, board
PtBeheerdersrechten), lost its "2 of 2 portals" line and its footer note the
moment it left OpenRegister.

## What changes

- The endpoint source reads the loaded answer's total at
  `sourceConfig.totalPath` (`total` by default), else counts the rows the
  answer held, and reports it through `total()`. The quick-filter `count()`
  reads the total the same way.
- A refused or unrequestable load reports 0.
