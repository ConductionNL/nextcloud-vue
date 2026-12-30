## ADDED Requirements

### Requirement: An index page orders rows by a rank field on the records
An index page whose config names `rankField` MUST order its rows by that field ascending, let a person move a row, and write the moved record's rank.

#### Scenario: Rows load in rank order with handles
- **GIVEN** an index page whose config names `rankField: "rank"`
- **WHEN** it loads with no other sort chosen
- **THEN** the rows are ordered by that field, ascending, and each row has a drag handle

#### Scenario: A drop writes one rank
- **GIVEN** a person drops a row between two others
- **WHEN** the drop completes
- **THEN** the moved record's rank is written so that it sorts between its new neighbours, and only the records whose rank changed are saved

#### Scenario: A sort or filter hides the handles
- **GIVEN** another sort is active, or a filter hides rows
- **WHEN** the page renders
- **THEN** the handles are hidden and a hint says to sort by rank to reorder

#### Scenario: A refused save restores the rows
- **GIVEN** the save is refused
- **WHEN** the drop completes
- **THEN** the rows return to their earlier order and the shared error message shows

#### Scenario: The manifest accepts rankField
- **GIVEN** the manifest schema
- **WHEN** a manifest uses `rankField` on an index page
- **THEN** it validates, and the docs page lists the option

#### Scenario: A list over several pages loads in rank order from the server
- **GIVEN** a self-fetched index page with `rankField` set, no sort chosen and more rows than one page holds
- **WHEN** a page loads
- **THEN** the request orders by the rank field ascending, so each page continues the rank order of the one before
- **AND** when a person chooses a sort, that sort is sent instead
