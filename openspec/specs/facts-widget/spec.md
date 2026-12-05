---
status: reviewed
---

# Facts widget Specification

## Purpose

CnFactsWidget draws a card of labelled facts read from an object, one entry per row, in the board look.

---

## Requirements

### Requirement: A facts row can be one line across both columns

A facts row with `inline: true` SHALL span both grid columns as one line: the label, the value and the value's buttons,
side by side. The other rows SHALL keep the label and value columns.

#### Scenario: DqContact Identiteit

- **GIVEN** Sanne de Vries' masked BSN with "Tonen"
- **THEN** "BSN", "*****4001" and "Tonen" share one line, above the "Geheimhouding" and "Bron" rows

### Requirement: A facts entry can write a date with the month spelled out

A facts entry or part with `format: "longdate"` SHALL show its date as day and full month, adding the year only
outside the current year.

#### Scenario: DqContact Historie

- **GIVEN** a record last changed on 3 October of this year
- **THEN** the part reads "3 oktober"

### Requirement: A line can join the line before it

A facts `line` or `text` with `joinPrevious: true` SHALL be written on after the line or text just before it, as one
paragraph, separated by `joinSeparator` (a space by default). With no line or text before it, it SHALL stand on its own.

#### Scenario: Sanne has a last contact

- **THEN** "Bereikbaar via" reads one paragraph: "Laatst contact op 14 oktober, via e-mail. Telefoon en e-mail staan niet in de basisregistratie."

#### Scenario: No contact moment yet

- **THEN** the card still reads "Telefoon en e-mail staan niet in de basisregistratie."

### Requirement: A board list's empty sentence is 14px muted

In the board look, a record list's empty sentence on a detail page SHALL be 14px, muted, on the normal line height.

#### Scenario: DqSociaalDomein Andere zaken van dit huishouden

- **THEN** "Geen andere zaken in dit huishouden die u mag zien" starts about 31px under the card title (probed 31.8; it was 33.8)

### Requirement: A text joined with a line break keeps the break

A `text` entry joined on with `joinSeparator: "\n"` SHALL show the break, so two lines read as one block without the gap between entries.

#### Scenario: DqOrganisatie KvK en adres

- **THEN** "Oosthavenweg 12" and "2999 AJ Zuiddrecht" are two lines of one block, 22px apart

### Requirement: A masked fact can be revealed by the server

A masked facts entry with `reveal: { url, path? }` SHALL fetch the value from `url` when the reader presses Show,
without a cache, and SHALL show that value; when the read fails it SHALL keep the mask and say the value could not
be shown.

#### Scenario: DqContact BSN

- **GIVEN** the Identity card's BSN row reads "*****7609" with reveal url `.../brpPerson/@objectId?_reveal=citizenServiceNumber`
- **WHEN** the reader presses Tonen
- **THEN** the widget requests that url and shows "123457609"

### Requirement: A facts row can take its label from the record or its context

A facts row with `labelPath` SHALL be labelled by the text at that path on the record or on the page's `@context`
records, and by its `label` when that path holds no text.

#### Scenario: DqSociaalDomein

- **GIVEN** a Jeugdwet case whose case type sets `handlerLabel: "Regisseur"`
- **THEN** the report card's handler row reads "Regisseur: Fatma Kaya"
- **AND** on an objection case without `handlerLabel` it reads "Behandelaar"

