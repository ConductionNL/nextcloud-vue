## ADDED Requirements

### Requirement: A section can read its cards from an app endpoint
A links page section MAY declare `cardsFrom` with `url` (and optional `params`, `responsePath`), `route`, `param`, `idField`, `labelField`, `descriptionField` and `icon`, in place of `register` and `schema`.

#### Scenario: The endpoint answers three items
- **WHEN** the page loads and the endpoint answers three items
- **THEN** the section shows three cards, each linked to `route` with the item's `idField` as `param`

#### Scenario: The endpoint answers no items
- **WHEN** the page loads and the endpoint answers no items
- **THEN** the section shows its `emptyText`, and the page shows its empty state when no section has cards

### Requirement: A links page can show a notice from its address
A links page MAY declare `notice: { fromQuery, text }`.

#### Scenario: The query parameter is present
- **WHEN** the page opens with `?unavailable=<slug>` and `notice.fromQuery` is `unavailable`
- **THEN** the notice shows with `{value}` in its text replaced by the slug

#### Scenario: The query parameter is absent
- **WHEN** the page opens without the parameter
- **THEN** no notice shows
