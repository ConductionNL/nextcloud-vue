# record-list-notes Specification

## Purpose

TBD - created by archiving change record-all-counted-sentence. Update Purpose after archive.

## Requirements

### Requirement: The record-all sentence can count the notes filled in

A notes list's `recordAll.text` SHALL take a plain sentence or count forms `{ zero?, one?, other }` in which `{count}`
is the number of rows with a note filled in and not yet recorded; the form follows that number as it changes. With
`recordAll.placement.sentence: true` the list SHALL draw the sentence in the placed card, above the ruled band with the
button pair.

#### Scenario: Two notes filled in

- **GIVEN** "Klaar voor vandaag?" with the placed sentence and two of three rows filled in
- **THEN** the card reads "De knop legt de 2 ingevulde notities en hun uren vast op hun zaak." above Annuleren and Dag afsluiten

#### Scenario: The placed sentence replaces the card's own text

- **GIVEN** "Klaar voor vandaag?" is a text card whose text widget sets its display in its style attribute
- **WHEN** the list places its sentence in that card
- **THEN** only the placed sentence shows; the card's own text is hidden, so the card is as tall as drawn (DqDagAfsluiten r44: 247 vs 183 with both texts)

### Requirement: The placed pair follows its card

A notes list with `noteAction.recordAll.placement.widget` SHALL put its closing pair in that card whenever the card is
on the page, also when the card comes on the page after the list or is drawn again, and SHALL keep the pair under its
rows while the card is not on the page.

#### Scenario: the card comes later

- **GIVEN** the list mounted before the "eod-ready" card
- **WHEN** the card comes on the page
- **THEN** Annuleren and Dag afsluiten stand at its foot, and not under the rows

#### Scenario: the grid draws the card again

- **GIVEN** the pair at the foot of the "eod-ready" card
- **WHEN** the grid replaces that card with a new one
- **THEN** the pair stands at the foot of the new card

### Requirement: the record-every pair can stand in its own card

A notes list with `noteAction.recordAll.placement.widget` MUST put its cancel and record-every buttons at the foot of that dashboard card, without its own title and sentence, and MUST keep the whole block under its rows when that card is not on the page.

#### Scenario: DqDagAfsluiten
- GIVEN the text card "Klaar voor vandaag?" (widget `eod-ready`) after "Vandaag vastgelegd"
- THEN Annuleren and Dag afsluiten stand under a rule at that card's foot
- AND "Nog open van vandaag" ends after its last row
