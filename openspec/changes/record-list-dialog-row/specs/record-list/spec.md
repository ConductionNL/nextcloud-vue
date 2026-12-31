## ADDED Requirements

### Requirement: A row's dialog receives the row and its id

A `rowActions` entry of `type: "open-modal"` SHALL open its dialog with the row as `object` and the row's id as `objectId`, the id read by `rowIdField` (else `id`, else `@self.id`). The entry's own `props` SHALL override both, and the row SHALL still be passed as `row`.

#### Scenario: A row's dialog knows its row
- GIVEN a record-list widget with `rowIdField: "uuid"` and a row action `{ "type": "open-modal", "target": "CnActionDialog", "props": { "config": { "confirm": { "request": { "url": "/apps/x/api/items/@objectId/revoke" } }, "summary": { "title": "{principal}" } } } }`
- WHEN the user chooses that action on the row with uuid `g-1` and principal `anna`
- THEN the dialog opens with `object` set to the row and `objectId` set to `g-1`, its summary reads `anna`, and confirming posts to `/apps/x/api/items/g-1/revoke`

#### Scenario: An action that names its own id keeps it
- GIVEN the same action with `"props": { "objectId": "other" }`
- WHEN the user chooses it
- THEN the dialog opens with `objectId` `other`
