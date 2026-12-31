# An index page folds child rows under their parent

## Why

Planninq's Projects page shows subprojects under their parent project and the projects in sections by portfolio. The index page already shows rows in sections by a field (`rowGroups`), but it cannot nest a child row under its parent, so the page stays a custom component (ConductionNL/planninq#1979, ConductionNL/nextcloud-vue#3800).

## What changes

- CnDataTable and CnIndexPage take `parentField` (manifest `config.parentField`): a child row is shown directly under its parent, indented by its depth, and a parent has a toggle that folds its children.
- The nesting works inside `rowGroups` sections, so a section's heading still counts every row of the section.
- A parent that is not among the rows (filtered out) leaves its children as top rows.
- The manifest schema (2.261.0), the docs and the Dutch and English labels of the toggle follow.

Grouping the card view under headings is the next slice of the same story.
