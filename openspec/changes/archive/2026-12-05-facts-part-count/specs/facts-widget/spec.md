# facts-widget Delta

## ADDED Requirements

### Requirement: A facts part can count a related list

A part of a facts row or line with `countFrom` SHALL show the number of records the named list holds for the given
filter, resolved against the record shown, with the part's `phrase` around it. While any count of the line cannot be
read the line SHALL say nothing; a count of zero SHALL show.

#### Scenario: Signed self-declarations of a tender

- **GIVEN** a row `{ label: "Received", parts: [{ countFrom: <signed bids of this case> }, { text: "of" }, { countFrom: <bids of this case>, phrase: "{n} tenderers, signed" }], separator: " " }`
- **THEN** the card reads "Received 5 of 5 tenderers, signed" when the case has five bids, all signed
- **AND** while either count is unknown the row is left out
