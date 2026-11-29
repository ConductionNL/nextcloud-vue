# stat-widget Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [stat-tile-counts-in-one-request](../../)

## ADDED Requirements

### Requirement: Stat tile counts that load together go out as one request

When two or more stat tiles (or a tile and its caption) read a `count` in the same task, the widget SHALL send those
counts as one request to OpenRegister's batch count endpoint, each filter with its tokens resolved and in the form the
list request sends it, and SHALL read a count its own way (aggregation `value`, or the list endpoint's total) when it
is alone, when its filter still holds an unresolved token, when the endpoint withholds it, or when the batch fails.

#### Scenario: dossiq My work count tiles

- GIVEN My work with count tiles filtered on `assignee: @me`
- WHEN the page loads
- THEN their counts arrive in one `POST /apps/openregister/api/objects/counts`
- AND no tile sends its own `aggregations/.../value` request
- AND each number equals the list's total for that filter

#### Scenario: An OpenRegister without the batch endpoint

- GIVEN the batch request answers 404
- THEN every tile reads its count with its own request, as before
