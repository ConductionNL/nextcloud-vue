## ADDED Requirements

### Requirement: A token or operator filter value is named in words

An active filter chip whose value is a filter token or an operator SHALL name it in words and SHALL NOT look the value up as a user or group: `@me` reads "me", `@myTeam` "my team", `IS NULL` "not set" and `IS NOT NULL` "set". Any other `@` token on a user or group filter SHALL show as written, without a lookup. A label the page gives in `filterLabels` SHALL still win.

#### Scenario: An unassigned filter
- **GIVEN** an index page filtered on `assignee: IS NULL`, where `assignee` is a `nextcloud-user` reference
- **WHEN** the active filter line draws the chip
- **THEN** it SHALL read "not set"
- **AND** no `core/autocomplete/get` request SHALL be sent for "IS NULL"

#### Scenario: My team
- **GIVEN** an index page filtered on `assignedGroup: @myTeam`, where `assignedGroup` is a `nextcloud-group` reference
- **WHEN** the active filter line draws the chip
- **THEN** it SHALL read "my team"
- **AND** no group name lookup SHALL be sent for "@myTeam"

@e2e exclude Asserted in tests/components/CnIndexPageActiveChipToken.spec.js; the lookups are mocked there.
