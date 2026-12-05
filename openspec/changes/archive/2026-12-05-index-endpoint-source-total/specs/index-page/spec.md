## ADDED Requirements

### Requirement: An endpoint index reports its total

An index page with `entitySource: "endpoint"` SHALL report the total of its last loaded answer, read at `sourceConfig.totalPath` (`total` by default), else the number of rows the answer held, so the page's count line and footer note show as on any other index page. A refused load, or a page without a `sourceConfig.url`, SHALL report 0.

#### Scenario: A portal administrator's narrowed Portals list

- **WHEN** the endpoint answers `{ "results": [two portals], "total": 2 }` on a board-look page with `countText` "{shown} of {total} portals"
- **THEN** the page says "2 of 2 portals" and shows its footer note

#### Scenario: The answer names no total

- **WHEN** the endpoint answers a bare array of three rows
- **THEN** the total is 3

#### Scenario: A refused load

- **WHEN** the endpoint answers 403
- **THEN** the total is 0
