# Proposal: widget-placeholder-row-variants

## Why

Ruben's review of the KVK movie (3 December 2026, item 1): loading states must follow the loaded layout. Launchpad's
Vandaag page waits in generic rows (an icon square and two bars) in 'Vandaag eerst', 'Mijn werkvoorraad' and 'Agenda',
while the loaded lists lead with a date column, a coloured left bar and a time column. The page changes shape when the
content arrives.

## What changes

- The closed placeholder shape set (`widget-placeholder-shape`, design D1) gains three row variants, each at the rows
  pitch (44 px), so capacity and clipping stay as they are:
  - `dated`: a date bone, a title line and a short subline;
  - `marked`: a thin bar the row's height, a title line and a short subline;
  - `timed`: a time bone and a title line.
- The markup contract gains `__date`, `__mark` and `__time`; `css/widget-placeholder.css` draws them and stays under
  2 KB minified. The manifest schema's `placeholder` enum and `widget-placeholders.json`'s build accept the new names.
- No widget type's registered default changes: which variant a list waits in depends on its content (an attention list
  in `layout: list`, an object list with a `rowMark`, a calendar in agenda view), so the host picks it per placement
  (launchpad does so in its first paint and its cards).

- Widgets that drew a spinner while their data loads wait in a placeholder instead: `CnDataTable` takes an opt-in
  `loadingPlaceholder` shape (and `loadingRows`), which `CnObjectListWidget` sets (`marked` with a `rowMark`, else
  `rows`); `CnStatWidget` draws a value-shaped bone and a caption bone (launchpad's greeting figures spun in empty
  white boxes).

## Impact

Additive. Existing shapes, markup and declarations are unchanged.
