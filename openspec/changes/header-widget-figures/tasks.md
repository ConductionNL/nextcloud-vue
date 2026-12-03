# Tasks: header-widget-figures

- [x] 1. `CnHeaderWidget`: `content.figures` rendered as stacked `CnStatWidget` tiles beside the greeting; `--cn-header-figure-*` variables.
- [x] 2. `tests/components/CnHeaderWidgetFigures.spec.js`.
- [x] 3. `docs/components/cn-header-widget.md`: "Figures beside the greeting".
- [x] 4. The header declares `figures[].label` and `figures[].caption` translatable (`CnHeaderWidget/index.js`), so a seed or manifest can give a figure a caption per language.
- [x] 5. `CnHeaderWidgetForm`: a caption and a label field per stored figure (`TranslatableWidgetFormsSweep`); Dutch strings in `l10n/nl.json`.
