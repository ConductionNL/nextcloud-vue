# cn-tasks-entity-source Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [task-inbox-counts-in-one-request](../../)

## ADDED Requirements

### Requirement: Inbox counts asked together go out as one request

When two or more inbox counts of the `tasks` source are asked in the same task (a quick-filter bar's tab counts), the
source SHALL send them as one request to OpenRegister's inbox counts endpoint, each query in the parameters the inbox
read would send without its page, and SHALL read a count as the total of a one-row inbox read when it is alone, when
the endpoint could not count its entry, or when the batch fails.

#### Scenario: dossiq Tasks quick-filter counts

- GIVEN the Tasks page with its scope tabs showing counts
- WHEN the page loads
- THEN the tab counts arrive in one `POST /apps/openregister/api/flow-tasks/counts`
- AND no tab sends its own `GET /apps/openregister/api/flow-tasks?...&limit=1`
- AND each number equals the inbox total for that tab's query

#### Scenario: An OpenRegister without the counts endpoint

- GIVEN the batch request answers 404
- THEN every tab reads its count with a one-row inbox read, as before
