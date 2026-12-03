# delta-side-column-by-id Delta

**Status**: proposed
**Scope**: nextcloud-vue

## ADDED Requirements

### Requirement: A detail page's side column merges by card id

`mergeManifestDelta` SHALL merge a page's `config.sideColumn` by entry `id`: a delta entry with a matching id patches that card, a new id is appended, `$op: "remove"` deletes one, and `__order.sideColumn` reorders.

#### Scenario: A story retitles one side card

- **GIVEN** a TicketDetail side column with cards `call-person` (Caller) and `side-cm-client` (Client)
- **WHEN** a delta sends `sideColumn: [{ "id": "call-person", "title": "Ondernemer" }]`
- **THEN** the column reads Ondernemer, Client, and `call-person` keeps its type and content

### Requirement: A keyed array delta with id-less entries replaces the array

When a delta's keyed array holds an entry that is not an object carrying the key, `mergeManifestDelta` SHALL replace the base array with the delta's array, as `diffManifest` emits it.

#### Scenario: A side column with a bare widget id

- **WHEN** a delta sends `sideColumn: ["ticket-related", { "id": "call-person", "type": "facts" }]`
- **THEN** the merged side column is exactly that array

#### Scenario: diff then merge round-trips

- **GIVEN** an edited manifest whose side column gained a bare widget id
- **THEN** `mergeManifestDelta(base, diffManifest(base, edited))` equals the edited manifest
