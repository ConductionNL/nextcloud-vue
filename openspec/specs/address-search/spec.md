# address-search

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [address-search-manual-fallback](../../changes/archive/2026-12-05-address-search-manual-fallback/), [address-search](../../changes/archive/2026-12-05-address-search/)

## Purpose

Requirements first introduced by the `address-search-manual-fallback` change.

## Requirements

### Requirement: An unavailable address search falls back to typed fields

With `manualFallback`, an address search that answers 404 or 503 SHALL show a stacked warning notice (`unavailableTitle`, default "Address search is not available right now"; `unavailableText`, default "Type the address yourself.") and fields for street and house number and postcode (and the place with `manualCity`), labelled by `manualLabels`. `manual` SHALL show the fields from the start. Typing SHALL emit `update:modelValue` with the joined address and `select` with `{ result: null, coordinates: null, address, manual }`. Without `manualFallback` the field SHALL keep its one-line note.

#### Scenario: The search is down

- **GIVEN** an address field with `manualFallback`
- **WHEN** the address search answers 503
- **THEN** a warning notice says "Address search is not available right now" and fields for street, house number and postcode show
- **AND** typing in them emits `select` with `result: null` and the joined address

#### Scenario: Without manualFallback the note stays

- **GIVEN** an address field without `manualFallback`
- **WHEN** the address search answers 404
- **THEN** the field keeps its one-line note and shows no typed fields

### Requirement: An address field over the PDOK Locatieserver

CnAddressSearch SHALL search once the reader typed `minLength` characters, through a PDOK proxy and never api.pdok.nl directly: `endpoint` when given, else `/apps/<id>/api/pdok` for the first installed id in `appCandidates`. It SHALL list the `suggest` documents, each with its display text and a second line of its kind and municipality, and SHALL run `free` with `rows` when nothing is suggested. Picking SHALL look up the document by id and emit its display text as `update:modelValue` and `{ result, coordinates, address }` as `select`; clearing SHALL emit null on both. A 404 or 503 from the proxy SHALL show that address search is unavailable, and the field SHALL stay usable.

#### Scenario: Choosing a case address

- **GIVEN** the field on an instance with openconnector installed
- **WHEN** the reader types "Beukenlaan" and picks "Beukenlaan 3, 3311AB Zuiddrecht"
- **THEN** it searched `/apps/openconnector/api/pdok/suggest`, looked the address up, and emitted the text with `{ lat: 51.81, lng: 4.81 }`

#### Scenario: No PDOK proxy

- **GIVEN** an instance without the proxy app
- **WHEN** the reader types an address
- **THEN** the field says address search is not available right now, and a form around it can still be saved
