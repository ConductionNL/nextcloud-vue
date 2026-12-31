# Data matrix as a page widget

## Why

`CnDataMatrix` edits a matrix in place, but an app still has to hand-build the view around it: list the rows, the
columns and the cells, save each edit and undo a refused one. learniq's gradebook and report-meeting view and stackiq's
compliance matrix do exactly that, so they stay `type: "custom"` pages. Story: ConductionNL/nextcloud-vue#3780.

## What changes

- A `data-matrix` widget (`CnDataMatrixWidget`) reads rows, columns and cells from the manifest (static lists or
  OpenRegister sources, page tokens resolved), saves an edited cell to its record (creating a missing one) or to a
  declared endpoint, and puts a refused cell back.
- `columnsPicker: true` lets the reader choose the columns; the choice stays in the address.
- `CnDataMatrix` gets a `tristate` cell type that cycles yes, no and unknown.
- Row and column actions (`rowActions`, `columnActions`) open a menu beside each label and dispatch through the shared action dispatcher; `CnDataMatrix` gains `row-actions` and `column-actions` slots for it.

## Impact

New widget key `data-matrix` in the dashboard catalog; `CnDataMatrix` gains a column type. No existing prop changes.
