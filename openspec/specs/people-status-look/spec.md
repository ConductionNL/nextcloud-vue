# people-status-look Specification

## Purpose

TBD - created by archiving change people-status-look. Update Purpose after archive.

## Requirements

### Requirement: A people list can mark each status with a dot
With `content.statusMarker: 'dot'` the widget MUST draw a dot in the status colour before each person's status.
Without it the status MUST stay text only.

#### Scenario: Dot marker
- GIVEN a list with `showFields.status: true` and `content.statusMarker: 'dot'`
- WHEN the widget renders
- THEN each status carries the class `cn-people-widget__status--dot`

#### Scenario: Default
- GIVEN a list without `content.statusMarker`
- THEN no status carries the class `cn-people-widget__status--dot`

### Requirement: A people list can choose the tone of a status
`content.statusTones` MUST map a status message or a status to one of success, warning, error, muted or info; a message
match MUST win over a status match; a tone outside that set MUST be ignored. Without a match the tone MUST follow the
status as before.

#### Scenario: Tone by message
- GIVEN `content.statusTones: { "Thuis": "info", "away": "muted" }`
- AND a person online with the message "Thuis" and a person away with the message "Verlof"
- THEN the first status has the tone info and the second the tone muted

### Requirement: A people list can leave out the emoji of a status message
With `content.statusIcons: false` the status MUST show the message without its emoji; by default the emoji stays.

#### Scenario: No emoji
- GIVEN a person whose status message is "Thuis" with the emoji 🏠 and `content.statusIcons: false`
- THEN the status reads "Thuis"
