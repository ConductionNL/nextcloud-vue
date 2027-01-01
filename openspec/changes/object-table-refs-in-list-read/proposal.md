# A table's list read carries the objects its reference cells point to

## Why

A self-fetching table with reference cells (`fkResolve`) reads its rows first. Only when the rows arrive do the cells read the objects they point to, in one more `objects/reads` with `_ids` or a single GET. On learniq's People page that second round adds about 190 ms after a first read that returns at about 1,290 ms (sandbox, warm; ConductionNL/learniq#3613). The cells already batch per tick, so what remains is the wait between the two rounds.

## What changes

- `CnDataTable`'s self-fetch adds a named extend, `_extend[_ref_<key>]=<key>`, for every `fkResolve` column. OpenRegister then renders the referenced object under `_ref_<key>` and leaves the uuid in `<key>` (`RenderObject::storeExtended`), so the rows keep the shape the cells expect.
- When the rows arrive, every `_ref_<key>` object goes into the object store's cache under the type the cell resolves, and the `_ref_<key>` keys are removed from the rows. The cell finds its object in the cache and sends no read.
- A reference the list read did not answer (not found, or not readable for this user) is not cached, so the cell keeps the batched read it uses today (`utils/batchedRefReads.js`).
- A comma-separated `_extend` string in the table's own parameters becomes a list first, so PHP does not let the named entries replace it.

## Out of scope

- Reference cells in tables fed by external `rows` or an app endpoint: those rows do not come from OpenRegister's list read.
- Dotted reference keys (`owner.name`): OpenRegister's named extend stores under a top-level key only.

Story: ConductionNL/nextcloud-vue#3928.
