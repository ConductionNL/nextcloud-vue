# party-picker Specification

## Purpose

One picker for a requester, client or contact, in every app.

## Requirements

### Requirement: One search field over several kinds of party

CnPartyPicker SHALL search every configured source once the reader typed `minLength` characters: an OpenRegister source with `_search` on its register and schema, a `contacts` source through Nextcloud's contacts menu. It SHALL list the rows as one list, each with its name (the source's `title` template), and a second line of the source's `label` and its `secondary` template, through the host translate; a failing source SHALL add nothing. Picking SHALL emit the row's id as `update:modelValue` and `{ source, id, label, secondary, row }` as `select`. A value not in the list SHALL show `selectedLabel`, else the name found by id in the OpenRegister sources.

#### Scenario: Aanvrager

- **GIVEN** the picker with a BRP persons source, a KvK companies source and a contacts source
- **WHEN** the reader types "Visser"
- **THEN** it lists "Henk Visser · Inwoner · Beukenlaan 3", "Visser Bouw B.V. · Organisatie · KvK 24157431" and the contact, and picking the company emits its id and the company source

### Requirement: A refused term is said under the field

When a source answers a search with a 400, CnPartyPicker SHALL say under the field that the search could not be read, followed by the server's message, and SHALL clear that line on the next search that no source refuses. A source that fails otherwise SHALL be named under the field as not searched.

#### Scenario: An unclosed bracket

- **GIVEN** the picker over BRP persons
- **WHEN** the reader types `Visser (` and OpenRegister answers 400 "Unclosed bracket at position 7."
- **THEN** the field says "This search could not be read. Unclosed bracket at position 7."

### Requirement: A party source can look a term up exactly

A party picker source with `lookup: { url, when }` SHALL send a typed term that wholly matches `when` as a POST of
`{ term }` to `url`, and SHALL list the answer's `results`, instead of searching the term as free text. A term that
does not match SHALL be searched as before.

#### Scenario: A BSN in the new-case dialog

- **GIVEN** the Resident source with `lookup: { url: "/apps/dossiq/api/people/lookup", when: "^[0-9]{9}$" }`
- **WHEN** the handler types "999990627"
- **THEN** the picker POSTs `{ term: "999990627" }` to the lookup and lists Sanne de Vries
