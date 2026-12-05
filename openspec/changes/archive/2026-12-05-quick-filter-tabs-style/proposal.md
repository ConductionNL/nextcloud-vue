# Quick filters can draw as underlined tabs

## Why

Board frankendesk/DqCases (design-system main, the v2 tricolore set) draws the case list's quick filters Open,
Waiting on the organisation, Completed and All as underlined tabs on a hairline: the current tab in the primary
colour, bold, with a 2px indicator, each count in a pill. CnQuickFilterBar only draws pills (and in the board look,
pressed chips). The same board marks the selected row with a 2px rail where the table draws 3px.

## What changes

- `CnQuickFilterBar` gets `variant`: `'chips'` (default, unchanged) or `'tabs'`. Tabs stay a `tablist` in every
  look. Styled in `css/quick-filter-tabs.css`, every value a CSS variable (`--cn-quick-filter-tab-*`,
  `--cn-quick-filter-tabs-line`) with Nextcloud-theme defaults.
- `CnIndexPage` gets `quickFilterStyle` (`pages[].config.quickFilterStyle`), passed to the bar in the toolbar and in
  its own row; a saved view may carry its own (`SAVED_VIEW_CONFIG_KEYS`).
- The selected table row's rail reads `--cn-table-row-selected-rail-width` (default 3px) and
  `--cn-table-row-selected-rail-color` (default the primary colour).
- Manifest schema v2 2.216.0: `quickFilterStyle` on the page config and in saved-view overrides.

## Impact

Opt-in only. Without `quickFilterStyle` every page draws the chips exactly as before; without the rail variables the
rail is 3px primary as before. Zuiddrecht and KvK set neither. La Frankendesk's case list (dossiq frankendesk example
set) sets `quickFilterStyle: "tabs"`; its token set may set the rail width.
