# manifest-actions (delta)

## ADDED Requirements

### Requirement: A row action starts a hosted sign-in

A manifest action of type `connect` SHALL call its `prepare` endpoint, post that answer to its `start` endpoint, and send the browser to the consent URL named by `followField` (default `url`) in the start answer, with the reader's session. It SHALL follow only an http(s) URL or a server-relative path. A failure in any call, an unresolved URL token or an answer without a safe address SHALL show the error and leave the row as it was. The manifest schema SHALL require `prepare` and `start` on a `connect` action.

#### Scenario: The three calls run in order and the browser follows the consent URL
- **GIVEN** a row action of type `connect` with `prepare`, `start` and `followField`
- **WHEN** the user presses it
- **THEN** `prepare` is called, its answer is posted to `start`, and the browser goes to the URL at `followField` in the start answer

@e2e exclude covered by tests/utils/actionsDispatcherConnect.spec.js (jest: the three calls, their order, the followed URL and the schema shape); a live sign-in needs a network account

#### Scenario: A failed call leaves the row as it was
- **GIVEN** a `connect` action whose `prepare` or `start` call fails
- **WHEN** the user presses it
- **THEN** the call's message shows, no later call runs and the browser stays on the page

@e2e exclude covered by tests/utils/actionsDispatcherConnect.spec.js (jest: a failed prepare, a failed start, an unsafe address and an unresolved token)

### Requirement: An index page finishes a hosted sign-in on return

An index page with `returnAction` SHALL call that endpoint once with the route's `:id` when its query carries `connected=ok`, then reload the list and show a success note. With any other `connected` value it SHALL show an error note and call nothing.

#### Scenario: The page finishes the sign-in
- **GIVEN** an index page with `returnAction` and a path with an optional `:id`
- **WHEN** the browser returns to the page path with `connected=ok`
- **THEN** the endpoint is called once with the id, the list reloads and a success note shows

#### Scenario: A refused sign-in is reported
- **GIVEN** the same page
- **WHEN** the browser returns with `connected` set to anything other than `ok`
- **THEN** an error note shows and the endpoint is not called

### Requirement: A connect action is hidden on rows that do not meet its visibleWhen

A `connect` row action with `visibleWhen` on a row field or on the page's readiness answer SHALL be hidden on a row that does not meet it.

#### Scenario: The action is hidden
- **GIVEN** a `connect` row action with `visibleWhen`
- **WHEN** a row does not meet it
- **THEN** the action is not shown on that row
