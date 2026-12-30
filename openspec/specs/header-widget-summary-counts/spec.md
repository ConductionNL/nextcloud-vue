# header-widget-summary-counts Specification

## Purpose

TBD - created by archiving change header-widget-summary-counts. Update Purpose after archive.

## Requirements

### Requirement: A greeting header can say a sentence with live counts
`CnHeaderWidget` SHALL render `content.summary.text` under its heading with every `{name}` replaced
by the live count `content.summary.counts.<name>` names, and SHALL render no sentence until every
count has been read.

#### Scenario: Counts fill their forms
- GIVEN a summary "Vandaag {cases} op jouw naam" with `cases` forms one "staat er {n} zaak" and
  other "staan er {n} zaken"
- WHEN the count of `cases` reads 7
- THEN the header says "Vandaag staan er 7 zaken op jouw naam"

#### Scenario: One uses the one form
- GIVEN a count with a `one` form "loopt {n} termijn"
- WHEN it reads 1
- THEN its placeholder becomes "loopt 1 termijn"

#### Scenario: A count without forms
- GIVEN a count without `one` and `other`
- WHEN it reads 3
- THEN its placeholder becomes "3"

#### Scenario: A failed count hides the sentence
- GIVEN a summary with two counts
- WHEN one of them fails or answers no number
- THEN no sentence renders
