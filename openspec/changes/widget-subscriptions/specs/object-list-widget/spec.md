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

### Requirement: A count tile recounts when another widget changes what it counts
`CnStatsBlockWidget` and `CnStatWidget` SHALL count again when a `cn:objects-changed` event names the register and
schema of a source they count (the stats block's `dataSource` or an entry, the stat tile's `source`), and SHALL stop
listening on unmount.

#### Scenario: A task ticked beside a task count
- GIVEN a stats block counting open tasks beside a list of tasks
- WHEN the reader ticks a task in the list
- THEN the stats block counts again

#### Scenario: A change of another schema
- GIVEN a stats block counting tasks
- WHEN a ticket is saved
- THEN it does not count again
