# manifest-delta-merge Specification

## Purpose

TBD - created by archiving change delta-query-presets-by-id. Update Purpose after archive.

## Requirements

### Requirement: An index page's query presets merge by id

`mergeManifestDelta` SHALL merge an index page's `config.queryPresets` by `id`: a delta entry whose `id` matches a base
preset SHALL be merged into it, a new `id` SHALL be appended, and `$op: remove` SHALL delete the matching preset.

#### Scenario: A delta retitles one preset
- **GIVEN** a page with presets `organisations` and `people`
- **WHEN** a delta sets `{ id: 'organisations', title: 'Ondernemingen' }`
- **THEN** the `organisations` preset SHALL read "Ondernemingen" and keep its columns and match
- **AND** the `people` preset SHALL be unchanged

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

### Requirement: Keyed structural merge of identity-bearing arrays

`mergeManifestDelta(base, delta)` SHALL merge the manifest's identity-bearing arrays **by key** rather than replacing them wholesale. The keyed arrays and their identity fields are `pages[]` by `id`, `widgets[]` by `id`, `menu[]` by `id`, and **a menu entry's nested `children[]` by child `id`**. Every other array is replaced (delta wins), preserving deep-merge behaviour. `diffManifest` SHALL use the same keyed-array set so `diff → merge` round-trips are symmetric for all keyed arrays, including nested `children[]`.

#### Scenario: Adding children to a group preserves existing children

- **GIVEN** a base manifest with a `menu` entry `{ id: 'CasesGroup', children: [{ id: 'AllCases' }] }`
- **WHEN** merging a delta `{ menu: [{ id: 'CasesGroup', children: [{ id: 'ct-bezwaar' }, { id: 'ct-subsidie' }] }] }`
- **THEN** the merged `CasesGroup.children` is `[AllCases, ct-bezwaar, ct-subsidie]` — the base child is preserved and the delta children are appended by id

#### Scenario: Patching a single child leaves siblings untouched

- **GIVEN** a `CasesGroup` with children `[{ id: 'AllCases', label: 'All cases' }, { id: 'ct-x', label: 'Old' }]`
- **WHEN** merging `{ menu: [{ id: 'CasesGroup', children: [{ id: 'ct-x', label: 'New' }] }] }`
- **THEN** `ct-x.label` becomes `'New'` and `AllCases.label` remains `'All cases'`

#### Scenario: Removing a single child via $op:"remove"

- **GIVEN** a `CasesGroup` with children `[{ id: 'AllCases' }, { id: 'ct-gone' }]`
- **WHEN** merging `{ menu: [{ id: 'CasesGroup', children: [{ id: 'ct-gone', $op: 'remove' }] }] }`
- **THEN** the merged children are `[AllCases]`

#### Scenario: diff → merge round-trips a nested child edit

- **GIVEN** a base menu group and an edited copy with one added and one removed child
- **WHEN** applying `mergeManifestDelta(base, diffManifest(base, edited))`
- **THEN** the result equals `edited`, and the emitted delta carries only the changed child (plus a `$op:'remove'` marker for the dropped one), not the whole `children[]`
