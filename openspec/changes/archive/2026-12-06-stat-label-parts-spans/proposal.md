# Proposal: stat tile label parts in spans of their own

## Why
A board-look stat tile whose label reads "<source> · <name>" sets the source in bold, but the separator and the name
are one bare text node. A host cannot stack the name on a line under the source (board LpStart "My work": the app name
16px bold with "Cases" 13px under it, beside a 36px icon tile) without hiding the separator, and a text node cannot be
styled.

## What changes
- CnStatWidget renders the separator as `<span class="cn-kpi-card__title-sep">` and the name as
  `<span class="cn-kpi-card__title-rest">`. No CSS changes: the tile looks exactly as before; the label text is
  unchanged ("dossiq · Cases").

## Impact
Markup only, neutral for every app. Hosts may style the two new classes (launchpad's per-dashboard customCss).
