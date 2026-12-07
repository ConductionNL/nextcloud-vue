## ADDED Requirements

### Requirement: A choice list can take its options from a concept scheme

A `field-list` with `variant: "options"` and `source: { field, schemes, concepts }` SHALL draw a switch between the own
list and a concept scheme. It SHALL be in the scheme mode while `field` holds a value. In the scheme mode it SHALL NOT
draw the own rows, add or remove; it SHALL offer the schemes read from `schemes.url` and list the chosen scheme's
concepts from `concepts.url` read-only. Choosing a scheme SHALL save `field` with one PATCH; choosing the own list SHALL
save `field` as null and SHALL leave the own options as stored. When both the own list and `field` hold a value the
card SHALL warn that the scheme wins.

#### Scenario: A field bound to a scheme
- **GIVEN** Soort bouwwerk names the scheme Bouwwerken (Woning WON, Dakkapel DAK) and has no own options
- **WHEN** the Keuzelijst card shows it
- **THEN** it lists Woning WON and Dakkapel DAK without grips, and "Begrippenlijst" is pressed

#### Scenario: Back to the own list
- **GIVEN** a field with own options Woning and a scheme
- **WHEN** the author presses "Eigen lijst"
- **THEN** one PATCH saves `conceptScheme: null` and the card lists Woning again
