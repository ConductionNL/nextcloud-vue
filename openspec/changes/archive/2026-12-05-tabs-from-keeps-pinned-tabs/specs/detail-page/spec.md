## ADDED Requirements

### Requirement: A pinned tab stays when a record picks its tabs

A tab of a `tabs` widget declared with `pinned: true` SHALL be drawn even when the list `tabsFrom` reads leaves it out.
It SHALL stand right after the nearest tab declared before it that the pick kept, or first when the pick kept none of
those. A pinned tab the list names SHALL take its place in the list as any picked tab does.

#### Scenario: A tab drawn for a case type shows beside the tabs the case type picks
- **GIVEN** a case page whose tabs are Overview, Progress (`pinned: true`), Files and History, and a case type that picks `overview`, `files` and `history`
- **WHEN** a reader opens a case of that type
- **THEN** its tabs SHALL read Overview, Progress, Files, History
