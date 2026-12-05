---
status: in-progress
---

# manifest-detail-related-and-aggregates Specification

**OpenSpec changes**: cn-related-widget-tabbed (in-progress — CnRelatedObjectsWidget self-fetches OpenRegister related content and renders a tabbed browser with count badges + per-tab open-in-sidebar)

## Purpose
TBD - created by archiving change manifest-detail-related-and-aggregates. Update Purpose after archive.

## Requirements

### Requirement: REQ-MDRA-1 — CnDetailPage SHALL render declarative related collections

`CnDetailPage` SHALL, when `relatedCollections` is a non-empty array, render a
`CnRelatedCollections` instance below the detail body forwarding the array;
each entry SHALL render a titled `CnObjectListWidget` whose filter is scoped to
the current object via `@objectId` / `@object.<field>` tokens. An empty /
omitted `relatedCollections` SHALL render no related section.

#### Scenario: related collections render with the configured entries
- GIVEN a `CnDetailPage` with `relatedCollections=[{ title: 'Cases', register: 'r', schema: 'case', filter: { client: '@objectId' } }]`
- WHEN the page renders
- THEN a `CnRelatedCollections` instance is mounted with those collections

#### Scenario: omitting related collections renders nothing
- GIVEN a `CnDetailPage` with no `relatedCollections`
- WHEN the page renders
- THEN no `CnRelatedCollections` instance is mounted

### Requirement: REQ-MDRA-2 — CnRelatedCollections SHALL map each entry to an object-list widget

`CnRelatedCollections` SHALL render one titled section per descriptor, mapping
`{ register, schema, filter, columns, sort, limit, rowRoute }` to a
`CnObjectListWidget` content blob (defaulting `limit` to 10), and SHALL re-emit
a `row-click` with `{ collection, row, index }`.

#### Scenario: descriptor maps to a list content blob
- GIVEN `CnRelatedCollections` with one descriptor `{ title: 'Cases', register: 'r', schema: 'case', filter: { client: '@objectId' }, rowRoute: 'cases-detail' }`
- WHEN it renders
- THEN one section titled `Cases` is rendered
- AND the contained `CnObjectListWidget` receives content `{ register: 'r', schema: 'case', filter: { client: '@objectId' }, rowRoute: 'cases-detail', limit: 10 }`

### Requirement: REQ-MDRA-3 — CnSummaryAggregates SHALL fetch object-scoped aggregates

`CnSummaryAggregates` SHALL, for each descriptor `{ label, register, schema,
metric?, field?, filter? }`, fetch one value from OpenRegister's ad-hoc
`/value` aggregation endpoint with the filter tokens resolved against the
detail-page object context (so `@objectId` scopes the aggregate), and render it
as a labelled chip. `CnDetailPage` SHALL mount it in the header when
`summaryAggregates` is non-empty.

#### Scenario: object-scoped count chip
- GIVEN `CnSummaryAggregates` with `[{ label: 'Open cases', register: 'pipelinq', schema: 'case', metric: 'count', filter: { client: '@objectId', status: 'open' } }]` and an object context `{ objectId: 'o1' }`
- WHEN it mounts
- THEN it requests the `/value` aggregation with `filter[client]=o1` and `filter[status]=open` and `metric=count`
- AND renders a chip labelled `Open cases` with the returned value

### Requirement: REQ-MDRA-4 — fetchAggregateValue SHALL accept an optional resolution context

`fetchAggregateValue` and `flattenAggFilter` SHALL accept an optional `ctx`
argument forwarded to `resolveFilterTokens`, so a caller can resolve
`@objectId` / `@object.<field>` tokens. Omitting `ctx` SHALL preserve the prior
behaviour (relative/`@me` tokens still resolve).

#### Scenario: ctx resolves @objectId in the aggregate filter
- GIVEN `fetchAggregateValue({ register: 'r', schema: 's', filter: { client: '@objectId' } }, { objectId: 'o1' })`
- WHEN it builds the request
- THEN the filter param `filter[client]` equals `o1`

### Requirement: REQ-MDRA-5 — a relation-link action SHALL patch a foreign key

`CnDetailPage` SHALL, for each `relationLinks` entry `{ label?, register,
schema, fkField, labelField?, allowCreate? }`, render a button that opens
`CnRelationLinkModal`. On confirm the modal SHALL merge `{ [fkField]:
<selectedId> }` onto the current object and save it via the object store, emit
`linked` with the saved object, and `CnDetailPage` SHALL re-fetch the object
and emit `relation-linked`.

#### Scenario: link button opens the modal with the page context
- GIVEN a `CnDetailPage` for object `o1` (type `r-s`) with `relationLinks=[{ register: 'r', schema: 'client', fkField: 'client' }]`
- WHEN the link button is clicked
- THEN `CnRelationLinkModal` is mounted with `register='r'`, `schema='client'`, `fkField='client'`, `currentType='r-s'`, and the current object

#### Scenario: confirming patches the FK and reloads
- GIVEN an open `CnRelationLinkModal` with a selected object id `client-99` and current object `{ id: 'obj-1', name: 'Jane' }`
- WHEN the link is confirmed
- THEN the store saves `{ id: 'obj-1', name: 'Jane', client: 'client-99' }`
- AND `linked` is emitted with the saved object
- AND the hosting `CnDetailPage` re-fetches the object and emits `relation-linked`

### Requirement: A related-object row names the object, never a number

`CnRelatedObjectsWidget` SHALL label an object row from the object's title fields, then from `givenName` and `familyName`, then from its schema's title. When `@self.schema` is a numeric id the widget SHALL read that schema's title once per page before it renders the rows, and SHALL translate it through the injected `cnTranslate`. The row SHALL show the schema title beside the label unless it repeats the label. The widget SHALL NOT show a numeric schema id as a label or meta.

#### Scenario: An object without a name reads as its schema
- **GIVEN** a related object whose `@self.name` is its uuid and whose `@self.schema` is `"120"`, the schema titled "Conference Signup"
- **WHEN** the Related panel renders
- **THEN** the row reads "Conference Signup" and no number

#### Scenario: A person reads by name
- **GIVEN** a related learner profile with `givenName` "Vera" and `familyName` "Hulstkamp"
- **WHEN** the Related panel renders
- **THEN** the row reads "Vera Hulstkamp" with the schema title beside it

#### Scenario: An unreadable schema shows no number
- **GIVEN** the schema of a related object cannot be read
- **WHEN** the Related panel renders
- **THEN** the row shows its label and no meta

### Requirement: REQ-MDRA-6 — CnRelatedObjectsWidget SHALL self-fetch and render related content as a tabbed browser

`CnRelatedObjectsWidget` SHALL, by default, fetch related content directly from
OpenRegister's per-object endpoints — deriving `register`, `schema`, and `id`
from `objectData['@self']` (overridable by the `register` / `schema` props and
the `objectId` prop) — and render the results as a **tabbed** browser: a tab
strip with one tab per non-empty group, each tab rendering its items inline
beneath the tab strip. The default data calls SHALL be one aggregated request to
`.../relations` (leaf groups: notes, tasks, emails, events, contacts, deck),
plus `.../uses`, `.../used`, and `.../files`; `.../contracts` MAY also be
fetched. Each tab SHALL show a count badge reflecting that group's `total`. A
group with zero items SHALL NOT render a tab, and when no group has items the
widget SHALL render its existing empty-state. While the initial fetch is in
flight the widget SHALL render a loading placeholder rather than the empty-state,
and SHALL show the empty-state only once fetching has completed. Sub-resource
requests SHALL bypass the HTTP cache (e.g. `cache: 'no-store'`) so a stale empty
response is never shown on load. Each item's display label SHALL be resolved from
the record's common title fields (e.g. `title`, `displayName`, `summary`,
`subject`, `name`) so leaf records such as contacts render a human-readable label
rather than an internal id. All existing props, events, and slots SHALL be
preserved, and every new prop SHALL have a default so existing consumers are
unaffected.

When the legacy `layout` value is selected, or when a `store` exposing the
`fetch*` actions is supplied and self-fetch is opted out, the widget SHALL fall
back to the deprecated store-action path (`store.fetchUses` / `fetchUsed` /
`fetchContracts` / `fetchFiles`) and emit a one-time `console.warn` deprecation
notice; otherwise self-fetch is the default and requires no consumer-store
changes.

#### Scenario: tabbed self-fetch from @self with count badges

- GIVEN a `CnRelatedObjectsWidget` with `objectData={ '@self': { register: 'r', schema: 's', id: '00000000-0000-0000-0000-000000000000' } }` and no `store`
- WHEN it mounts
- THEN it requests `/apps/openregister/api/objects/r/s/00000000-0000-0000-0000-000000000000/relations`, plus `/uses`, `/used`, and `/files` for the same object
- AND it renders a tab strip with one tab per non-empty group
- AND each rendered tab shows a count badge equal to that group's `total`

#### Scenario: register/schema props override @self

- GIVEN a `CnRelatedObjectsWidget` with `register='override-r'`, `schema='override-s'`, `objectId='00000000-0000-0000-0000-000000000000'`, and `objectData` whose `@self` names a different register/schema
- WHEN it mounts
- THEN the endpoint URLs are built from `override-r` / `override-s` / `00000000-0000-0000-0000-000000000000`, not from `@self`

#### Scenario: empty groups render no tab and the empty-state shows

- GIVEN a `CnRelatedObjectsWidget` whose every group returns `total: 0`
- WHEN fetching completes
- THEN no tab is rendered
- AND the existing empty-state is shown

#### Scenario: a loading placeholder shows during the initial fetch (not the empty-state)

- GIVEN a `CnRelatedObjectsWidget` whose sub-resource requests have not yet resolved
- WHEN it is mounting and no group has items yet
- THEN it renders a loading placeholder
- AND it does NOT render the "nothing related" empty-state until fetching has completed

#### Scenario: a leaf record renders a human-readable label

- GIVEN a contacts group whose record carries `displayName: 'Jan Jansen'` and an internal numeric link id
- WHEN the contacts tab renders
- THEN the row label is `Jan Jansen`, not the internal id

### Requirement: REQ-MDRA-7 — clicking a related item SHALL deep-link to its owning Nextcloud app

`CnRelatedObjectsWidget` SHALL, when a related item is clicked in tabbed mode,
navigate to where that item lives in Nextcloud rather than relying on a host
sidebar. A **file** SHALL open via the canonical `/f/{fileid}` permalink; a
record carrying its own `url` / `link` / `accessUrl` SHALL open that; known leaf
types (e.g. contacts, deck) SHALL build their owning-app route from the record's
identifiers; a related **object** SHALL emit `select-object` so the host routes
to the object's own detail page. When no owning-app link can be resolved, the
widget SHALL emit `select-related` (`{ group, item }`) so the host can route it.
The widget SHALL NOT render an "open in sidebar" affordance; the `openInSidebarLabel`
prop is retained as a deprecated no-op for backward compatibility.

#### Scenario: a file row deep-links to its Nextcloud permalink

- GIVEN a rendered `CnRelatedObjectsWidget` with a Files tab whose record has fileid `4242`
- WHEN the file row is clicked
- THEN the widget opens `/f/4242` in a new tab

#### Scenario: an unresolvable leaf item falls back to a host event

- GIVEN a `mails` tab item with no `url` and no known owning-app route
- WHEN the item is clicked
- THEN no navigation URL is opened
- AND the widget emits `select-related` with `{ group: 'mails', item }`
