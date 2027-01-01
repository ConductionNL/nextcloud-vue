## Why
The `data-matrix` widget reads one record per cell. A cohort review grid whose rows are report cards keeps its subject cells inside each card (`subjectGrades[]`), so it could not be config.

## What changes
- `cells.embedded` (`{ field, columnField, valueField }`) reads the cells from an array held in each row record of `rowSource`.
- Editing a field of an embedded cell PATCHes the row record with the array, the edited entry changed and the others kept. A refused save restores the cell.

Story: ConductionNL/nextcloud-vue#3972.
