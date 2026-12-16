# people-chosen-order Specification

## Purpose

TBD - created by archiving change people-chosen-order. Update Purpose after archive.

## Requirements

### Requirement: A people list can put chosen people first

CnPeopleWidget SHALL list the people named in `content.order` first, in that order, and everyone else after them in
the source's order. Without `content.order` it SHALL keep the source's order.

#### Scenario: Seven chosen of eleven
- **GIVEN** a group of eleven, `order` naming seven of them and `limit: 7`
- **WHEN** the list renders
- **THEN** it shows exactly those seven, in the order given

#### Scenario: Unknown uids
- **GIVEN** `order` naming a uid that is not loaded
- **THEN** that uid is skipped and the others keep their places

#### Scenario: Default
- **GIVEN** no `order`
- **THEN** the list keeps the source's order, as before

### Requirement: The presence line counts everyone loaded

CnPeopleWidget SHALL count present people over everyone loaded while nobody searches, the same people its total
counts, also when a `limit` keeps some of them off the list; during a search it SHALL count the matches shown.

#### Scenario: Nine of eleven with a limit of seven
- **GIVEN** eleven people loaded, nine of them online or away, and `limit: 7`
- **THEN** the presence line reads "9 of 11 present"
