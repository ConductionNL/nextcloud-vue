# people-plain-rows Specification

## Purpose

TBD - created by archiving change people-plain-rows. Update Purpose after archive.

## Requirements

### Requirement: A people list can draw its rows without profile links

CnPeopleWidget SHALL draw each row as plain text when `content.profileLinks` is false, and as a link to the person's
profile otherwise.

#### Scenario: Plain rows
- **GIVEN** a people list with `profileLinks: false`
- **WHEN** it renders
- **THEN** no row is a link, and the name, role and status keep the widget's own colours

#### Scenario: Default
- **GIVEN** a people list without `profileLinks`
- **THEN** each row links to the person's profile, as before

### Requirement: A people list can cap its rows

CnPeopleWidget SHALL show at most `content.limit` rows while nobody searches, without Load more.

#### Scenario: Seven of eleven
- **GIVEN** a team of eleven and `limit: 7`
- **THEN** the list shows seven rows and no Load more button
