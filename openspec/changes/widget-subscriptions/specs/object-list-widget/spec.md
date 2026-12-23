## ADDED Requirements

### Requirement: An object list reads again when another widget changes its objects
`CnObjectListWidget` SHALL read its rows again when a `cn:objects-changed` event names its register and schema (a part
the event leaves out matches). It SHALL NOT read again for its own announcement, while a read is in flight, or when its
rows are handed in through `presetRows`, and it SHALL stop listening on unmount.

#### Scenario: A task ticked in another list
- GIVEN two lists of the `tasks` register and `task` schema on one page
- WHEN the reader ticks a task in the first list
- THEN the second list reads its rows again, and the first list does not

#### Scenario: A change of another schema
- GIVEN a list of tasks
- WHEN a ticket is saved elsewhere on the page
- THEN the list reads nothing
