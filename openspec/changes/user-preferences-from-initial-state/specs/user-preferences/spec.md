# user-preferences Delta: user-preferences-from-initial-state

## ADDED Requirements

### Requirement: A page may carry the user's preferences

When the page carries `user_preferences` in the app's initial state (an object
of preference key to stored value, holding every preference the user has set
for the app), `readUserPreference(appId, key)` SHALL answer the first read of
each key from it without a request: a held value is the stored value, and a key
the object does not hold is unset (the browser mirror, then the fallback). A
second read of the same key, and any read after `writeUserPreference` of that
key, SHALL ask `GET /apps/{appId}/api/preferences/{key}` as before. Without the
initial state, or when it is not an object, every read asks the endpoint as
before. The walkthrough loaders SHALL take `<completionConfigKey>` and its
`-progress` twin from the same snapshot when the page carries no
`walkthrough_preferences`.

#### Scenario: A carried value answers the first read

- **GIVEN** the page carries `user_preferences` `{ "columns.Cases": "[\"title\"]" }`
- **WHEN** `readUserPreference(app, 'columns.Cases')` is called
- **THEN** it answers `['title']` and no request is made

#### Scenario: A key the snapshot does not hold is unset

- **GIVEN** the page carries `user_preferences` `{}`
- **WHEN** `readUserPreference(app, 'cn_manual_order_Cases', [])` is called
- **THEN** it answers `[]` and no request is made

#### Scenario: A second read asks the endpoint

- **GIVEN** the page carries `user_preferences` `{ "x": "1" }` and `x` was read once
- **WHEN** `readUserPreference(app, 'x')` is called again
- **THEN** the endpoint is asked

#### Scenario: A page that carries nothing

- **GIVEN** no `user_preferences` initial state
- **WHEN** `readUserPreference(app, 'x')` is called
- **THEN** the endpoint is asked

#### Scenario: The walkthrough preferences come from the snapshot

- **GIVEN** the page carries `user_preferences` `{ "walkthrough_completed_version": "1.2.0" }` and no `walkthrough_preferences`
- **WHEN** CnAppRoot resolves the walkthrough with completion key `walkthrough_completed_version`
- **THEN** neither walkthrough preference GET is made, the seen version is `1.2.0` and the progress is unset
