# Proposal: stat-grid-tiles-box

## Why

Board DqTenant draws the Facturatie card's four figures (Oktober, Dit jaar, Verwacht dit jaar, Quota) as small grey
tiles: a 13px label, a 17px value and a 13px caption on a tile padded 10px 12px with an 8px radius, 10px apart.
The `stat-grid` widget only drew them flat with large KPI figures, so dossiq's organisation page read off the board
(dossiq tenant-quotas-enforced-and-billing-shown 3.2). `stats-block` already boxes its grid with `tiles: "box"`, but
on a detail page the figures belong to the host's titled card, which is what `stat-grid` is for.

## What changes

- `stat-grid` takes `content.tiles: "box"`: each cell on a grey tile of its own at the board's sizes. Without it
  nothing changes.
