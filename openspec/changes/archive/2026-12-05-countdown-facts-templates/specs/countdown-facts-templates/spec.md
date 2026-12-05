# countdown-facts-templates Delta: countdown-facts-templates

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [countdown-facts-templates](../../)

## Purpose

A term card's rows can say what a term is made of, as the boards write it, without the record storing the sentence.

## ADDED Requirements

### Requirement: A term card row can write a sentence from the record

A `facts` row of CnCountdownWidget SHALL take `text`, a template filled from the bound record with the page's
formatters (or the library's built-in ones when none are provided), or a list of templates of which the first that
fills is shown. A row SHALL take `cases` (`[{ when, text }]`) and show the text of the first case whose condition holds
on the record, else its own `text`. A row with `visibleWhen` SHALL be left out where the condition does not hold. A row
whose value is empty SHALL be left out, and a `{ label, field }` row SHALL read as before.

#### Scenario: The statutory term in words
- **GIVEN** a case with `statutoryTerm` `P42D` and a `statutoryDeadline`
- **WHEN** the card has a row `{ label: 'Wettelijk', text: '{statutoryTerm|termDuration}, tot {statutoryDeadline|date}' }`
- **THEN** the row reads "6 weken, tot" and the date

#### Scenario: The extension, used or not
- **GIVEN** a row with `cases` `[{ when: { field: 'extensionCount', op: 'gt', value: 0 }, text: 'Gebruikt' }]` and `text` `Mogelijk, nog niet gebruikt`
- **WHEN** the case's `extensionCount` is 0
- **THEN** the row reads "Mogelijk, nog niet gebruikt", and once it is 1 it reads "Gebruikt"

#### Scenario: A row only for some records
- **GIVEN** a row with `visibleWhen` `{ field: 'caseTypeIdentifier', value: 'klacht-behandeling' }`
- **WHEN** the record is a permit case
- **THEN** the row is left out
