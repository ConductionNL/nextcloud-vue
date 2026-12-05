## MODIFIED Requirements

### Requirement: A system marker's reason reads in the reader's language
The attention flag widget SHALL pass the reason of each marker the system raised through the host translate, as it does the panel label, and SHALL show a person's flag reason and history reasons as written.

#### Scenario: a reason stored in the source language
- **GIVEN** a record with a marker whose reason is "Deadline passed" and a host catalogue that translates it to "Termijn verstreken"
- **WHEN** the widget renders
- **THEN** the marker reads "Termijn verstreken"

#### Scenario: a reason the catalogue does not know
- **GIVEN** a marker reason that is not a key in the host catalogue
- **WHEN** the widget renders
- **THEN** the reason is shown as stored

#### Scenario: a person's own words
- **GIVEN** a flag raised with the reason "Deadline passed"
- **WHEN** the widget renders
- **THEN** the flag reason is shown as written
