# data-display Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [answered-names-remembered](../../)

## ADDED Requirements

### Requirement: A name lookup the server answered is remembered even when it names the id

A user or group display-name lookup whose request the server answered SHALL be remembered in the tab like a found name,
also when the answer is the id itself: a group or user whose display name equals its id, and a user lookup sent at once
that the autocomplete answers without a match. A lookup whose request failed SHALL NOT be remembered, so the next load
asks again.

#### Scenario: dossiq Cases with a group named by its id

- GIVEN a Cases list whose Team column shows the group `dossiq-sociaal-domein`, whose display name is its id
- AND an assignee `rbac-editor` that is not a Nextcloud user
- WHEN the page is loaded a second time within five minutes in the same tab
- THEN no `core/autocomplete/get` request is sent for either id
- AND the cells show the ids, as on the first load

#### Scenario: The lookup failed

- GIVEN the autocomplete request for a user answers 500
- WHEN the page is loaded again
- THEN the user is looked up again
