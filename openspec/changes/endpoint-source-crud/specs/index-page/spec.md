## ADDED Requirements

### Requirement: An index page over an app endpoint creates, edits and deletes rows
An index page with `entitySource: "endpoint"` and no OpenRegister schema MUST take its form fields from the manifest `form.fields`, save through `saveEndpoint`, and delete a row through `sourceConfig.deleteEndpoint`.

#### Scenario: Add a row from declared fields
- GIVEN a `type: "index"` page with `"entitySource": "endpoint"`, a `sourceConfig.url`, `saveEndpoint` and a manifest `form.fields` list (no register or schema)
- WHEN the user clicks Add and saves
- THEN the form shows the declared fields, POSTs to `saveEndpoint.create`, and the list refreshes

#### Scenario: Edit and delete a row
- GIVEN the same page
- WHEN the user edits or deletes a row
- THEN the edit is sent to `saveEndpoint.update` with the row id and a delete goes to a declared `deleteEndpoint` after the shared confirm dialog

#### Scenario: Cards carry the row actions
- GIVEN an endpoint index with `"view": "cards"` and per-card `rowActions`
- WHEN the page renders
- THEN each row is a card with its actions, as the table view offers them

### Requirement: A detail page reads a singleton endpoint record
A detail page with `entitySource: "endpoint"` and `sourceConfig.singleton: true` MUST read the one record the endpoint returns on a route without `:id`.

#### Scenario: Singleton record
- GIVEN a `type: "detail"` page with `"entitySource": "endpoint"` and `sourceConfig.singleton: true`
- WHEN the page mounts on a route without `:id`
- THEN it reads the one record the endpoint returns and renders its widgets

### Requirement: Group and admin conditions hide widgets and actions
A widget or action with a condition on the user's groups or admin status MUST NOT be drawn for a user outside it, and the server MUST still decide on every call.

#### Scenario: Gated by group
- GIVEN a widget or action with `visibleIf` on `user.groups` or `user.isAdmin`
- WHEN a user outside that group opens the page
- THEN the widget or action is not drawn, and the server still decides on every call
