## ADDED Requirements

### Requirement: A matrix cell can live inside its row record

The `data-matrix` widget SHALL read its cells from an array inside each row record when `cells.embedded` names the array field, the column field and the value field, and SHALL save an edited entry by writing the row record with the other entries kept.

#### Scenario: Cells from an embedded array
- **GIVEN** a matrix widget whose rows are records of one schema and each record holds an array of cell objects
- **WHEN** the page loads
- **THEN** one column per distinct `columnField` shows the cell's `valueField`, and a cell with no entry shows a dash

#### Scenario: Editing a field of an embedded cell
- **GIVEN** a cell with a second editable field, such as a comment
- **WHEN** the user edits it
- **THEN** the row record is saved with that array entry changed and the other entries kept, and a refused save restores it
