# Tasks: widget-placeholder-row-variants

- [x] 1. `WIDGET_PLACEHOLDER_SHAPES`, the build's shape list and the manifest schema enum accept `dated`, `marked`, `timed`
- [x] 2. `CnWidgetPlaceholder` draws the three variants at the rows pitch; jest covers lead column, line count and snapshots
- [x] 3. `css/widget-placeholder.css` draws `__date`, `__mark`, `__time` and stays under 2 KB minified
- [x] 4. Docs: `docs/components/cn-widget-placeholder.md` lists the variants and their markup
- [x] 5. `CnDataTable` takes `loadingPlaceholder` / `loadingRows` (default: the spinner as before); `CnObjectListWidget` waits in `marked` rows with a `rowMark`, else `rows`; `CnStatWidget` draws a value bone and caption bone instead of a spinner
- [x] 6. `CnWidgetWrapper` holds the loading content area at the height of the rows or lines it draws (count, else one), so a size-to-content card shows them (KVK 'Mijn werkvoorraad' collapsed to its header while loading)
- [x] 7. `CnStatusList` waits in bones of its items (title, meta line, status pill) instead of a spinner (launchpad 'Mijn zaken')
