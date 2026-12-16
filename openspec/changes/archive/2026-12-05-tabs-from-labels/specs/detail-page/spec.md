## ADDED Requirements

### Requirement: A record can name the tabs it picks

An entry of the list `tabsFrom` reads MAY be `{ id, label }`. The tab SHALL keep its place in the pick and SHALL show
that label, a string or a language map read in the user's language. A plain id entry SHALL keep the tab's own label.

#### Scenario: A grant names its tabs as the board does
- **GIVEN** a case type whose `tabs` are `overview`, `{ id: case-files, label: { nl: Documenten, en: Documents } }` and `{ id: case-grant-decisions, label: { nl: Besluiten, en: Decisions } }`
- **WHEN** an English reader opens a case of that type
- **THEN** its tabs SHALL read Overview, Documents, Decisions
