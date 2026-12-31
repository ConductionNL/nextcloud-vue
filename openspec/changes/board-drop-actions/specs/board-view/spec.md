## ADDED Requirements

### Requirement: A drop can call an endpoint

A board view or a column field that declares `onDrop` with `type: "api-call"` SHALL send that call when a card is dropped on another column or moved there from its Move menu, and SHALL NOT write the object field. `@row.<field>` SHALL resolve to a field of the card, `@column` to the value the target column stands for (the referenced id on a reference column, else the column key) and `@columnKey` to the column key, in the `url` and at any depth of the `payload`. A refused call SHALL put the card back and show the server's message. A call whose address names a field the card lacks SHALL NOT be sent. A named `moveHandler` SHALL take precedence over `onDrop`, and a board-level `onDrop` SHALL apply only while the columns come from `statusField`.

#### Scenario: a drop sends the declared call
- **GIVEN** a board view with `"onDrop": { "type": "api-call", "url": "/apps/pipelinq/api/leads/@row.id/move", "payload": { "to": "@column" } }`
- **WHEN** the user drops lead 12 in the Won column
- **THEN** a POST SHALL go to `/apps/pipelinq/api/leads/12/move` with `{ "to": "<the Won column's value>" }`
- **AND** no PATCH of the lead SHALL be sent

#### Scenario: a refused call puts the card back
- **GIVEN** the same board
- **WHEN** the server answers the call with an error whose message is "A won lead needs a value."
- **THEN** the card SHALL return to its column
- **AND** the board SHALL show "A won lead needs a value."

#### Scenario: a named handler still wins
- **GIVEN** a board with both `moveHandler` and `onDrop`
- **WHEN** the user drops a card
- **THEN** the handler SHALL make the move and the call SHALL NOT be sent

### Requirement: A drop can ask a form first

A board view whose `onDrop` declares a `dialog` (`title`, `confirmLabel`, and the form's JSON Schema in `schema`) SHALL open that form when a card is dropped, and SHALL send the call with the form's values added to the body only after the form is confirmed. Cancelling the form SHALL put the card back without a call.

#### Scenario: the form opens before the call
- **GIVEN** a drop with `"dialog": { "title": "Why was it lost?", "schema": { "type": "object", "properties": { "reason": { "type": "string" } } } }`
- **WHEN** the user drops a card in the Lost column and fills in the reason
- **THEN** the call SHALL carry the reason in its body

### Requirement: A board's columns can follow a parent record

A board whose `columnsFrom` names a related collection scoped by a parent picker SHALL draw that parent's records as its columns, and SHALL redraw them when another parent is picked.

#### Scenario: another pipeline is picked
- **GIVEN** a board with `columnsFrom` the stages of the picked pipeline
- **WHEN** the user picks another pipeline
- **THEN** the columns SHALL be that pipeline's stages

### Requirement: Swimlanes follow a declared sort

A board with `swimlanes`, or grouping by a computed field, SHALL draw its cards in lanes, sorted by the declared sort.

#### Scenario: cards in lanes
- **GIVEN** a board with swimlanes by owner and a sort by due date
- **WHEN** it renders
- **THEN** every card SHALL sit in its owner's lane, earliest due date first

### Requirement: A card can move without dragging

Every board card that can move SHALL offer a Move menu listing every other column of its lane, and picking one SHALL run the same move a drop runs, `onDrop` included.

#### Scenario: a keyboard user moves a card
- **GIVEN** a keyboard user on a board with `onDrop`
- **WHEN** they open a card's Move menu and pick Won
- **THEN** the declared call SHALL be sent, as for a drop
