# user-preferences Specification

## Purpose

TBD - created by archiving change user-preferences-from-initial-state. Update Purpose after archive.

## Requirements

### Requirement: A page may carry the reader's preferences

When the page carries `user_preferences` (`{ values: { <stored key>: <stored value> } }`)
in the app's initial state, `readUserPreference(appId, key)` SHALL answer from
it and make no `GET /apps/{appId}/api/preferences/{key}` request. The stored key
is the preference key lower-cased with every character outside `[a-z0-9-]`
removed, at most 64 characters. A key absent from `values` SHALL be treated as
the endpoint's `{ value: null }` (never set). `writeUserPreference` SHALL update
the carried value, so a later read on the same page returns what was written.
Without the key, or when its value is not `{ values: <object> }`, every read
SHALL ask the endpoint as before. The initial state SHALL be read once per app
and page.

#### Scenario: The column layout is carried

- **GIVEN** the page carries `user_preferences` `{ values: { columnsregisters: "{\"columns\":[\"title\"],\"pinned\":1}" } }`
- **WHEN** the Registers list reads `columns.registers`
- **THEN** the layout `{ columns: ["title"], pinned: 1 }` is used and no preference request is made

#### Scenario: A preference the reader never set

- **GIVEN** the page carries `user_preferences` `{ values: {} }`
- **WHEN** any preference is read
- **THEN** the fallback is answered and no preference request is made

#### Scenario: Nothing is carried

- **GIVEN** the page carries no `user_preferences`
- **WHEN** a preference is read
- **THEN** it is read from the endpoint as before

#### Scenario: A write on the same page

- **GIVEN** the page carries `user_preferences` `{ values: {} }`
- **WHEN** `columns.registers` is written and read again on the same page
- **THEN** the written layout is answered without a request
