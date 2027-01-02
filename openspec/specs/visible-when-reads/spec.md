# visible-when-reads Specification

## Purpose

A read the page already made answers the next widget asking the same url.

## Requirements

### Requirement: A condition read serves the same endpoint-source read

When a `visibleWhen` endpoint condition reads a url and it answers, an `endpointSource` GET of that same url without
params SHALL be served from that answer within the endpoint-source cache lifetime, unless the endpoint-source cache
already holds or is running that read. A failed condition read SHALL NOT be remembered.

#### Scenario: a gated filter listing its options from its condition's url
- **GIVEN** a widget with `visibleWhen: { endpoint: "/apps/x/api/team", field: "scopes", op: "notEmpty" }` and `endpointSource: { url: "/apps/x/api/team", responsePath: "scopes" }`
- **WHEN** the page evaluates the condition and the widget mounts
- **THEN** `/apps/x/api/team` SHALL be requested once
- @e2e exclude {request count; covered by tests/utils/visibleWhenServesEndpointSource.spec.js}

### Requirement: Identical condition reads that run at the same time are asked once

When `visibleWhen` conditions that name the same endpoint or source url are evaluated while a GET of that url is still running, the library SHALL share that GET and SHALL NOT send a second one. Once the GET settles, whether it succeeded or was refused, the url SHALL be forgotten, so a later evaluation sends a new GET. A refused shared GET SHALL make every condition that waited on it evaluate to false.

#### Scenario: Three evaluators on one case page
- **GIVEN** a detail page whose grid widget, tab stack and header action each have a condition on `/apps/dossiq/api/case-types/t-1/terms`
- **WHEN** the page evaluates them at the same moment
- **THEN** one GET of that url is sent and every condition reads its answer

#### Scenario: A later evaluation asks again
- **GIVEN** a GET of a condition url that has settled
- **WHEN** the same condition is evaluated again
- **THEN** a new GET is sent

### Requirement: A condition read and an endpoint-source read of one url share one GET while it runs

When a `visibleWhen` endpoint condition and an `endpointSource` GET without params name the same url, and one of them
is evaluated while the other's GET of that url is still running, the library SHALL send one GET and answer both from
it. A refused shared GET SHALL make the condition evaluate to false, SHALL fail the endpoint-source read, and SHALL be
forgotten, so the next evaluation or read sends a new GET.

#### Scenario: a banner condition and record lists on one overview url
- **GIVEN** a dashboard page with a banner `visibleWhen: { endpoint: "/apps/openregister/api/v1/archival/overview", field: "heldOffLists", op: "gt", value: 0 }` and record lists with `endpointSource: { url: "/apps/openregister/api/v1/archival/overview", responsePath: "destructionLists" }`
- **WHEN** the page loads and the widgets read at the same time, in either order
- **THEN** `/apps/openregister/api/v1/archival/overview` SHALL be requested once
- @e2e exclude {request count; covered by tests/utils/visibleWhenServesEndpointSource.spec.js}

### Requirement: A condition that only counts shares the page's counts

A `visibleWhen` `source` condition that reads only the total of its list, for a caller that does not show the row, SHALL take its count from the page's shared counts (a count of the same list already on its way, or the counts batch of the same task) and SHALL read its list itself only when no shared count answers. While a `source` condition's own list read runs, a count of the same list SHALL take that read's total instead of sending a request of its own.

#### Scenario: the banner and the KPI tile count the same list
- **GIVEN** a dashboard with a KPI tile counting `portalAccessRequest` with `state: pending` and a banner whose `visibleWhen.source` counts the same list and whose texts do not name the subject
- **WHEN** the page loads
- **THEN** the pending count SHALL be asked once
- **AND** the banner SHALL show when that count is above 0

#### Scenario: a banner that names its subject
- **GIVEN** a banner titled `{subject.displayName} wacht`
- **WHEN** its condition is read
- **THEN** the condition SHALL read the first row of its list
- **AND** a count of the same list asked while that read runs SHALL take its total

#### Scenario: a filter testing for no value
- **GIVEN** a `source` filter with a field set to `null`
- **WHEN** the condition is read
- **THEN** it SHALL read its own list, not the counts batch

### Requirement: An endpoint condition waits for the record fields it names

An endpoint condition whose URL names a field of the record (`@object.<field>`)
SHALL send no request while that field is absent, null or empty, and SHALL read
false until it is there, so a page still loading its record never sends a
half-built URL such as `/api/case-types//terms`.

#### Scenario: a header action's condition while the case loads
- **GIVEN** a header action `visibleWhen: { endpoint: "/apps/dossiq/api/case-types/@object.caseType/terms" }`
- **WHEN** the condition is evaluated with the record's id but without its `caseType`
- **THEN** no request SHALL go out and the action SHALL stay hidden
- @e2e exclude {request shape; covered by tests/utils/visibleWhenEndpointTokens.spec.js}

### Requirement: A detail page and its tab stacks ask a record's condition once per version

On a detail page, the endpoint and source `visibleWhen` conditions of the grid widgets and of the widgets in a tab stack (`widgetIds`) on the same record SHALL share one read per url for each version of the record (`@self.updated`). The page SHALL start a new set of reads when the record or its `@self.updated` changes. A refused read SHALL be forgotten, so the next evaluation asks again. A tab stack showing another record than the page SHALL ask on its own.

#### Scenario: Grid and tab stack name the same endpoint
- **GIVEN** a case page whose tab stack and grid both have a condition on `/apps/dossiq/api/cases/c-1/completeness`
- **WHEN** the tab stack evaluates it as it mounts and the grid evaluates it after the case type arrives
- **THEN** one GET of that url is sent for the open
- **@e2e** tests/components/CnTabsWidgetStackRecordCondition.spec.js

#### Scenario: A saved record is asked again
- **GIVEN** a case whose conditions were read
- **WHEN** the case is saved and its `@self.updated` changes
- **THEN** the next evaluation sends a new GET
