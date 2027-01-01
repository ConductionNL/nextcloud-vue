# object-table-refs-in-list-read

## ADDED Requirements

### Requirement: A table's list read carries the objects its reference cells point to

A self-fetching table SHALL ask its list read for the objects its `fkResolve` columns point to, with OpenRegister's named extend `_extend[_ref_<key>]=<key>`. It SHALL write every object that comes back into the object store's cache under the type the cell resolves, and remove the `_ref_<key>` entries from the rows before they reach the cells.

#### Scenario: A reference column is answered by the list read

- **GIVEN** an `object-table` widget whose columns include `fkResolve` cells
- **WHEN** the widget reads its rows
- **THEN** the rows and the objects those cells point to come back in one round
- **AND** no `_ids` read or single-object GET follows for them

#### Scenario: A reference the list read did not answer still resolves

- **GIVEN** a reference cell whose object is not in the list read's answer
- **WHEN** the cell renders
- **THEN** it falls back to the batched read it uses today (`utils/batchedRefReads.js`) and shows the same label as now
