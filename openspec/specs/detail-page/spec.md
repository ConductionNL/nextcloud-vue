---
status: reviewed
---

# Detail page Specification

## Purpose

A header line can name a count in the singular or the plural.

---

## Requirements

### Requirement: A header line can name a count in the singular or the plural

A detail page's `headerMeta` MAY be `{ count, one, other, zero? }`. The page SHALL read the `headerMetaCounts` total
named by `count`, and SHALL show the `one` form for 1, the `zero` form for 0 when one is given, and the `other` form
otherwise, each translated on its own and filled as a string `headerMeta` is. While that total is missing the line
SHALL be left out.

#### Scenario: DqOrganisatie

- **GIVEN** `headerMeta: { count: "open", one: "{count:open} open case", other: "{count:open} open cases", zero: "" }`
- **THEN** an organisation with one open case reads "1 lopende zaak", with two "2 lopende zaken", and with none no line

### Requirement: An app widget takes its props from the manifest

A detail-page widget whose type is an app registry entry SHALL receive the props its `props` map names: literal values as written, and `@objectId`, `@object.<field>`, `@config.<key>` and `@content.<path>` tokens resolved against the page's record, the app config and the widget's own `content`. Only props the component declares SHALL be passed. A token that does not resolve SHALL be left out. A widget whose props ask for `@objectId` SHALL NOT mount while the page has no record id.

#### Scenario: Relationships on a client
- **GIVEN** a widget `{ "type": "ContactRelationshipsWidget", "props": { "entityId": "@objectId", "entityType": "client" } }`
- **WHEN** the client page shows client-1
- **THEN** the component receives `entityId: "client-1"` and `entityType: "client"`

### Requirement: Quick actions and the next step card can follow the open tab

A quick action written `{ id, tabs?, notTabs? }` SHALL show as a button only while the open body tab passes the same
rule as a side card: with `tabs`, one of them is open; with `notTabs`, none of them is open. On another tab the action
SHALL be listed in the Actions menu. `nextStep` with `tabs` or `notTabs` SHALL render its card only on a tab that
passes that rule. A page that names no tabs SHALL render as before.

#### Scenario: DqZaakAssistent

- **GIVEN** the case page declares `nextStep.notTabs: ["ai-oversight"]` and quick actions "Document" and "Contact"
  with `notTabs: ["ai-oversight"]`
- **WHEN** the handler opens AI-toezicht
- **THEN** the "what now" card is gone and the only quick action is "Bericht"

### Requirement: A detail page can draw a band across the page above the body and the side column

CnDetailPage SHALL take a `band` prop (manifest `config.band`), a list whose entries are a widget id declared in
`widgets`, a widget definition, or `{ widgetId, span, chrome }`. When the list resolves to at least one visible widget the page
SHALL draw the band between the header and the body, across the page's full width, so the body and the side column both
start under it. An entry SHALL take `span` twelfths of the row (default 12) and the entries SHALL wrap when the row is
full or too narrow. An entry whose `visibleWhen` does not hold SHALL take no room. An entry's `chrome` (`card` or `bare`) SHALL
choose its frame; without it a `banner` widget SHALL draw bare and any other widget as a card. Without `band` the page SHALL render as before.

#### Scenario: PtPortal

- **GIVEN** a portal's detail page whose `config.band` lists the four traffic KPIs at span 3 and the start-page notice
- **AND** a side column
- **THEN** the four KPIs stand in one row across the page and the notice under them, full width
- **AND** the tabs and the side column both start under the band

#### Scenario: no band

- **GIVEN** a detail page without `config.band`
- **THEN** no band element is rendered and the layout is unchanged

### Requirement: A detail header link builds its URL from the record

A detail page header action with `href` SHALL resolve the `@object.<field>`, `@objectId`, `@page.<key>` and `@config.<key>`
tokens in that `href` against the shown record before it resolves the URL, so a link can point at a URL built from the
record. An `href` without tokens SHALL resolve as before.

#### Scenario: PtPortal "Website bekijken"

- **GIVEN** a portal with slug `zuiddrecht` and a header action `{ href: "/apps/portaliq/site?route=%2F&portal=@object.slug", target: "_blank" }`
- **THEN** the button links to the instance URL of `/apps/portaliq/site?route=%2F&portal=zuiddrecht` in a new tab

### Requirement: A detail page's own primary action is a link

When no stage action stands in for it, a detail page's `primaryAction` with `route` (and an optional `query`) SHALL render
as an in-app link a plain click routes to; with `href` (its record tokens resolved) it SHALL link there in a new tab.
The `primary-action` event SHALL still be emitted.

#### Scenario: PtPortal "Nieuwe pagina"

- **GIVEN** a portal page whose `primaryAction` is `{ label: "New page", route: "Pages", query: { action: "create" } }`
- **THEN** the primary button links to the Pages route with `?action=create`, and a plain click routes there in the app

### Requirement: A detail band can be compact

A detail page with `config.bandDensity: "compact"` SHALL, in the board look, keep 12px between band tiles and 20px
between band rows, let a band tile shrink to 120px, and draw a stacked stat in the band as a white tile with a hairline
and radius 10, padded 12px 14px, its 13px label 2px over a 20px value at the normal line height. Without
`bandDensity` the band SHALL be unchanged.

#### Scenario: PqOrganisatie's six figures

- GIVEN the client page in the board look with the contact strip and six stats in a compact band
- THEN the six figures stand in one row across a 1120px page, 12px apart, each 67px high
- AND the row stands 20px under the contact strip

### Requirement: A record page breadcrumb can name more than one level

When `breadcrumb` is a list, CnDetailPage SHALL draw each crumb with a label, in order, before the record's current
crumb. `currentField` and `separator` SHALL be read from the last crumb that sets them. One crumb SHALL work as before,
and an empty list SHALL draw no trail.

#### Scenario: DqZaaktype

- **GIVEN** `breadcrumb: [{ label: "Settings", href: "/index.php/settings/admin/dossiq" }, { label: "Case types", route: "CaseTypes" }]`
- **THEN** the trail reads "Settings / Case types / Omgevingsvergunning regulier"

### Requirement: A detail card can fold to its header

A detail-page widget drawn as a card (the body grid or the side column) whose definition says `collapsible: true` SHALL
draw the card's fold button, which folds the card to its header and opens it again. A definition that also says
`collapsed: true` SHALL be drawn folded until the user opens it. A widget drawn bare (a tab panel) SHALL ignore both
keys, and a widget without `collapsible` SHALL be drawn as before.

#### Scenario: A side card served folded
- **GIVEN** a case page whose side column holds the task list with `collapsible: true` and `collapsed: true`
- **WHEN** the handler opens the case
- **THEN** only the task list's header shows, with a button "Expand Tasks"
- **AND** clicking it shows the task list

#### Scenario: A card without the key
- **GIVEN** a side card without `collapsible`
- **WHEN** the page is drawn
- **THEN** the card shows no fold button and its body is visible

### Requirement: A consumer widget on a card surface gets the titled card

On a card surface outside a body grid cell, CnDetailWidgetHost SHALL draw a consumer-registry widget whose registry
entry says `chrome: "card"` inside the titled card (CnWidgetWrapper) with the widget definition's title. Without it, in
a body grid cell and in bare chrome, the widget SHALL be drawn as before.

#### Scenario: The location map in the side column

- **GIVEN** an app widget `case-map` titled "Locaties" in the side column, registered with `chrome: "card"`
- **THEN** it shows in a card titled "Locaties"

#### Scenario: A widget that draws its own card

- **GIVEN** a registry entry without `chrome: "card"`
- **THEN** no card is drawn around it, as before

### Requirement: The edit form's header can name the record

CnDetailPage SHALL hand its record edit form the configured `editEyebrow`, translated by the host, as the dialog's
eyebrow, and none when it is not configured. The configured edit title, subtitle and eyebrow SHALL have their
`{field}` tokens filled from the record as the header line fills them, an enum value reading its translated label.
Text without tokens SHALL be shown as configured.

#### Scenario: Board PqTicketBewerken

- **GIVEN** a ticket page with `editEyebrow: "Edit · {reference}"` and `editSubtitle: "{reference} · {ticketType}"`
- **WHEN** the agent opens Bewerken on ticket PQ-2026-0417, a request
- **THEN** the form reads "Bewerken · PQ-2026-0417" over its title and "PQ-2026-0417 · Verzoek" under it

### Requirement: A detail page's edit form can carry a subtitle

CnDetailPage SHALL hand its record edit form the configured `editSubtitle`, translated by the host, as the dialog's
subtitle, and SHALL hand it no subtitle when none is configured.

#### Scenario: DqZaakDialogen Zaak bewerken

- **WHEN** a page configures `editSubtitle` and the user opens Edit
- **THEN** the edit dialog shows that line, translated, under its title

### Requirement: A detail page's edit form can carry its own title

CnDetailPage SHALL title its record edit form with the configured `editTitle`, translated by the host, and SHALL fall
back to the Edit button's label when none is configured.

#### Scenario: DqZaakDialogen Zaak bewerken

- **WHEN** a page configures `editTitle` "Edit case" and the user presses Bewerken
- **THEN** the edit dialog is titled "Zaak bewerken"

### Requirement: The edit button label follows the reader's language

CnDetailPage SHALL run a manifest `editLabel` through the host translate function.

#### Scenario: A Dutch reader

- **GIVEN** `editLabel: "Deviate with a reason"` and an app catalogue that translates it to "Afwijken met reden"
- **THEN** the header button reads "Afwijken met reden"

### Requirement: A detail page over an app endpoint keeps the other parts of the answer

A detail page with `entitySource: "endpoint"` SHALL put every part of the answer named in `sourceConfig.attach`
(record key to dot-path in the answer) on the record it read at `recordPath`. A path the answer does not hold SHALL be
left out, so a field of the record keeps its value. An `attach` that is not a map SHALL be ignored. An answer without a
record SHALL still show the not-found state, whatever parts it holds.

#### Scenario: A report with its thread

- **GIVEN** a detail page with `sourceConfig` `{ url: "/apps/x/api/reports/{id}", recordPath: "report", attach: { messages: "messages" } }`
- **AND** the endpoint answers `{ report: { id: "r1" }, messages: [{ id: "m1" }] }`
- **WHEN** the handler opens report r1
- **THEN** the record is `{ id: "r1", messages: [{ id: "m1" }] }` and a `conversation` widget on `field: "messages"` shows m1

### Requirement: A conversation reply is posted under the endpoint's own field

A conversation with an `endpoint` SHALL post the reply text under `messageKey` (`message` by default), beside its
payload and its reply option. When the endpoint's answer does not echo the text, the conversation widget SHALL ask the
page to read the record again (`cn:page:refresh`); an echoed text SHALL show at once without a second read.

#### Scenario: A reply visible to the reporter

- **GIVEN** a conversation widget with `messageKey: "body"` and the reply option `{ key: "visibleToReporter" }`
- **WHEN** the handler sends "We looked into it." with the option on
- **THEN** the endpoint receives `{ body: "We looked into it.", visibleToReporter: true }`
- **AND** the page reads the record again, so the stored reply shows in the thread

### Requirement: A detail page can read its record from an app endpoint

A detail page with `entitySource: "endpoint"` SHALL read its record with a GET of `sourceConfig.url`, the record id
filled in for `{id}`, and SHALL read it at `sourceConfig.recordPath` when set. A refused (403) or missing (404) record,
or an answer that holds no record, SHALL show the not-found state. Without a url naming `{id}` nothing SHALL be requested.

#### Scenario: A cash register audit entry

- **GIVEN** a detail page with `entitySource: "endpoint"` and `sourceConfig.url` `/apps/pipelinq/api/kassakoppeling/audit/{id}`
- **WHEN** the auditor opens entry a1
- **THEN** the page shows the entry the endpoint answers for a1

### Requirement: A facts amount can be stored in cents

A facts entry with `format: "currency"` and `minorUnits: true` SHALL read its value as cents.

#### Scenario: An audit amount

- **GIVEN** an audit entry whose `amount` is 1250
- **THEN** the entry reads "€ 12,50"

### Requirement: A record page header line can count a list

With `headerMetaCounts` CnDetailPage SHALL count each named list, a register list as one list total and a named source by
its rows, and SHALL fill `{count:<name>}` in `headerMeta` with it. While a count is missing it SHALL leave the line out.

#### Scenario: DqTenant

- **GIVEN** `headerMeta: "one of {count:organisations} organisations on this environment"` and `headerMetaCounts: { organisations: { entitySource: "organisations" } }`
- **AND** six organisations
- **THEN** the line reads "een van 6 organisaties op deze omgeving"

### Requirement: A record can name its primary action

A detail page with `primaryActionFrom` SHALL read that path like a `visibleWhen` field. When it holds the id of a
declared header action whose own `visibleWhen` shows it to the reader, that action SHALL be the record's primary
button. An id no header action declares, an empty value, or an action hidden by its own `visibleWhen` SHALL leave the
stage's primary action and `primaryAction` in place, so the record's data never widens who may act.

#### Scenario: A complaint leads with its finding

- **GIVEN** the case type names `record-finding` as its primary action
- **AND** the page declares a header action `record-finding` the reader may use
- **WHEN** a case of that type opens
- **THEN** the primary button is "Record finding"

#### Scenario: The declaration cannot widen who may act

- **GIVEN** the case type names `record-finding` as its primary action
- **AND** that action's own `visibleWhen` hides it from the reader
- **WHEN** a case of that type opens
- **THEN** the primary button is the stage's primary action, not "Record finding"

### Requirement: Quick actions can be read from more than one path

A detail page whose `quickActionsFrom` is a list of paths SHALL read them in order and take the first list that names
a declared header action. When none does, `quickActions` SHALL stay.

#### Scenario: The newer key leads the older one

- **GIVEN** `quickActionsFrom` is `["@context.caseType.headerActions", "@context.caseType.quickActions"]`
- **AND** the case type lists only `quickActions`
- **WHEN** a case of that type opens
- **THEN** its quick actions are the ones `quickActions` lists

### Requirement: The next-step stages can come from the record

With `nextStep.stagesFrom` set, CnDetailPage SHALL read that field path like a `visibleWhen` field (the record and its `visibilityContext` records). When it holds a non-empty object of stages, or an object whose `stages` is one, the "what now" card SHALL use those stages for the record; otherwise it SHALL use `nextStep.stages`. Titles, labels and hints SHALL still go through the host translate.

#### Scenario: A case type's own steps

- **GIVEN** `nextStep: { stagesFrom: "@context.caseType.nextStep", stages: {…} }` and a case type whose `nextStep` names the stage `in_behandeling` with its own checklist
- **WHEN** a case of that type in that stage opens
- **THEN** the card shows the case type's title and checklist, and a case type without `nextStep` shows the declared stages

### Requirement: A detail page can draw page filters that its widgets read

CnDetailPage SHALL take `pageFilters` (manifest `config.pageFilters`) with the shape and behaviour a dashboard's page
filters have: each entry writes its choice into the page's workspace context under its `key`, seeded from `default` or
the first option, with `control: "segmented"` drawn as a segmented group and anything else as a select, and options
listed, generated (`type: "quarter"` / `"year"`) or read (`optionsFrom`). The page SHALL provide that context as
`cnWorkspaceContext`, so a widget anywhere on the page resolves `@page.<key>` / `@workspace.<key>` against it. The
filters SHALL be drawn in the band, above its widgets, also when the band has no widgets. The seeding, option loading
and change handling SHALL be the same code a dashboard runs (one shared mixin).

#### Scenario: PtPortal period

- **GIVEN** a portal's detail page with `pageFilters: [{ key: "period", control: "segmented", options: 7, 30, 365, default: "30" }]`
- **AND** four KPI widgets whose endpoint params read `@page.period`
- **THEN** the band shows one "Periode" segmented group with 30 selected, and choosing 7 makes every KPI ask for 7 days
- **AND** no KPI draws a period picker of its own

#### Scenario: a dashboard keeps its page filters

- **GIVEN** a dashboard with page filters
- **THEN** they seed, load options and write the workspace context exactly as before

### Requirement: A sub-record trail can show its parent record

A crumb of CnDetailPage's `breadcrumb` MAY carry `parent`, the name of a `visibilityContext` entry, instead of `label`.
When the loaded record holds a reference in that entry's field, the crumb SHALL show the parent record's `labelField`
value, else its name or title, else the crumb's translated `label`, and SHALL link to `route` with the parent's id in the
`param` route parameter (default `id`), or to `href` with `{id}` replaced by the parent's id. When the record holds no
reference, the crumb SHALL be left out, and a trail with no crumb left before the record SHALL draw nothing.

#### Scenario: A sub-case

- **GIVEN** `visibilityContext: { parentRecord: { field: "parent", register: "app", schema: "case" } }` and
  `breadcrumb: [{ label: "Cases", route: "Cases" }, { parent: "parentRecord", labelField: "identifier", route: "CaseDetail" }]`
- **WHEN** a case whose `parent` is the case `Z-2026-001` opens
- **THEN** the trail reads "Cases / Z-2026-001 / <the case>", and the middle crumb links to `CaseDetail` with that case's id

#### Scenario: A case without a parent

- **GIVEN** the same page
- **WHEN** a case without `parent` opens
- **THEN** the trail reads "Cases / <the case>"

### Requirement: A header pill can read a value from an endpoint
A `typePill` or `statusPill` with `endpointSource` (and no `field`, `text` or `countFrom`) MUST show the value the endpoint answers at its `responsePath`, mapped through `labels`, `colorMap` and `values` exactly as a field pill maps a field. The request MUST resolve the `@objectId` and `@object.<field>` tokens like a widget's `endpointSource`. Nothing MUST render while the value is being read, after a failed read, or when the value is empty or not a string or number. The pill MUST read again when the record or its resolved request changes.

#### Scenario: A pupil's state today in the header
- GIVEN a detail page with `statusPill: { endpointSource: { url: '/apps/learniq/api/pupils/@object.ncUserId/page', responsePath: 'header.statePill.value' }, labels: { 'in-class': 'In de klas' } }`
- AND the endpoint answers `{ header: { statePill: { kind: 'today', value: 'in-class' } } }` for Vera
- WHEN her page opens
- THEN the header shows the pill "In de klas"

#### Scenario: A failed read shows no pill
- GIVEN the same pill
- WHEN the endpoint answers an error
- THEN no status pill renders and the page still opens

### Requirement: A header pill label can name the record's fields

A header pill's label SHALL have its `{field}` tokens filled from the record after translation. A token whose field
is empty SHALL be left out of the label.

#### Scenario: A published case type version

- **GIVEN** `statusPill: { field: "isDraft", labels: { "false": "Version {version} published" } }` and version 4
- **THEN** the pill reads "Versie 4 gepubliceerd" in Dutch

### Requirement: A header pill can show a referenced record's label

With `resolve: { register, schema, labelField? }`, a field pill SHALL show the label of the record whose id its field
holds, read with the library's reference-label resolver, and SHALL use that label as its colour key. While the lookup
runs, and when it finds nothing, the pill SHALL show the raw value.

#### Scenario: The case type pill

- **GIVEN** `typePill: { field: "caseType", resolve: { register: "dossiq", schema: "caseType", labelField: "title" } }`
- **AND** a case whose `caseType` is the id of the case type titled "Woo-verzoek"
- **THEN** the pill reads "Woo-verzoek"

### Requirement: A record can pick its quick actions

A detail page with `quickActionsFrom` SHALL read that path like a `visibleWhen` field. When it holds a list naming
declared `headerActions` ids, those SHALL be the record's quick actions, in that order. An id no header action declares
and an action defined in the data SHALL be dropped. An empty or missing list SHALL keep `quickActions`.

#### Scenario: A youth-care case type

- **GIVEN** the case type lists `["plan-meeting", "message"]` as its quick actions
- **WHEN** a case of that type opens
- **THEN** its quick actions are "Plan a meeting" and "Message"

### Requirement: A detail page can make a record read-only by a condition

CnDetailPage SHALL take `readOnlyWhen`, a local condition in the `visibleWhen` grammar on the record and its
`visibilityContext` records. While the condition holds, the page SHALL withdraw its Edit button and the header actions
with role `edit` or `update`, and SHALL tell its widgets that updates are refused, so inline editors are off, as when
`can.update` is false. While the record or its context records are loading, and without the option, the controls SHALL
stay as they are.

#### Scenario: A merged record

- **GIVEN** `readOnlyWhen: { field: "mergedInto", op: "notEmpty" }`
- **WHEN** a record whose `mergedInto` holds another record's id opens
- **THEN** the page shows no Edit button and no edit-role header actions

#### Scenario: A record that was not merged

- **GIVEN** the same page
- **WHEN** a record with an empty `mergedInto` opens
- **THEN** Edit shows as before

### Requirement: A crumb can show for one kind of record

A breadcrumb crumb with `visibleWhen` SHALL show only when its condition holds for the record in view.

#### Scenario: PqContactmoment

- **GIVEN** a ticket of type interaction
- **THEN** the trail reads "Contactmomenten / PQ-2026-0423", and a request keeps "Vragen en meldingen"

### Requirement: The next step can differ per kind of record

`nextStep.variants` SHALL let the first variant whose `when` holds replace the declared title and stages.

#### Scenario: PqContactmoment Wat nu?

- **GIVEN** a contact moment in progress
- **THEN** the card lists "De klant is bekend", "Gekoppeld aan het verzoek waar het over ging" and "De uitkomst is genoteerd"

### Requirement: A side card can follow the open tab

A `tabs` widget on a CnDetailPage SHALL report its open tab's id to the page, on mount and on every switch. A side column entry with a non-empty `tabs` list SHALL show only while one of those tab ids is open; an entry without `tabs` SHALL show beside every tab. Edit mode SHALL show every entry.

#### Scenario: Velden

- **GIVEN** a case type page whose side column holds "Keuzelijst" with `tabs: ["fields"]` and "Historie" without `tabs`
- **WHEN** the reader opens the Velden tab, then the Statussen tab
- **THEN** Keuzelijst and Historie show beside Velden, and only Historie beside Statussen

### Requirement: A record can pick the side column and its order

A detail page MAY declare `sideColumnFrom`, a field path read like a `visibleWhen` field. When its value for the
record is a non-empty list of widget ids, the side column SHALL show those `sideColumn` entries in that order and leave
the others out; each entry SHALL still follow its own `visibleWhen`, and an id that names no entry SHALL be skipped.
When the value is anything else, the side column SHALL be `sideColumn` as declared.

#### Scenario: A case type without a list keeps the declared column
- GIVEN `sideColumnFrom: "@context.caseType.sideCards"` and a case type with no `sideCards`
- WHEN the case page renders
- THEN the side column is the declared one

#### Scenario: A case type with a list sets the column and its order
- GIVEN a case type with `sideCards: ["consent", "deadline"]`
- WHEN the case page renders
- THEN the side column shows consent, then deadline, and no other card

### Requirement: A detail page can keep its side column in the declared order

In the board look a detail page SHALL put a notice first and the History card last in its side column, unless
`sideColumnOrder` is `declared`; then it SHALL keep the order of `sideColumn`.

#### Scenario: History on top

- **GIVEN** a board-look detail page with `sideColumn: ["history", "form", "preview"]` and `sideColumnOrder: "declared"`
- **THEN** the side column reads History, then the form, then the preview

#### Scenario: Default

- **GIVEN** the same page without `sideColumnOrder`
- **THEN** the History card is last

### Requirement: A timeline widget can show a few changes

A timeline widget SHALL show only the first `limit` events of its order when `content.limit` is a positive whole number,
and SHALL leave audit-trail reads out of its events.

#### Scenario: A short History card

- **GIVEN** a timeline with `auditTrail: true`, `order: "desc"` and `limit: 3`, over a record read many times and changed four times
- **THEN** it lists the three newest changes and no reads

### Requirement: A side column widget shows only while its visibleWhen holds

CnDetailPage SHALL leave a side column entry (inline or a reference to `widgets`) out while its `visibleWhen` does not
hold for the record and the records `visibilityContext` names, evaluated exactly as for grid widgets, including endpoint
and source conditions. Edit mode SHALL show every entry. A side column with no visible entry SHALL not be drawn.

#### Scenario: A committee card on objections only

- **GIVEN** a side column entry with `visibleWhen: { field: "@context.caseType.category", op: "eq", value: "Bezwaar" }`
- **THEN** it shows on an objection case and not on a Woo request

#### Scenario: A local field condition

- **GIVEN** an inline side entry with `visibleWhen: { field: "status", op: "eq", value: "open" }`
- **THEN** it shows while the record is open

### Requirement: A record can pick its tabs and their order

With `tabsFrom` set, CnDetailPage SHALL read that field path like a `visibleWhen` field (the record and its `visibilityContext` records). When it resolves to a non-empty list of tab ids, each `tabs` widget on the page SHALL show the tabs whose id (`id`, else `widgetId`, or the string entry) the list names, in the list's order, and SHALL leave the others out; ids that name no tab SHALL be skipped. Any other value, or a list that names none of the widget's tabs, SHALL keep the declared tabs. Edit mode SHALL show every tab, and the declared widget definitions SHALL NOT be changed.

#### Scenario: A tender case

- **GIVEN** a case page with a tabs widget Overview, Files, Submissions, Publications, History and `tabsFrom: "@context.caseType.tabs"`
- **WHEN** the case's type lists `["submissions", "publications", "files", "history"]`
- **THEN** the tabs read Submissions, Publications, Files, History, and a case whose type lists none keeps all five

### Requirement: A detail page can name the record by a field

With `titleField` set (a dotted path), the detail page SHALL name the record by the record's value at that path: the
heading, and the breadcrumb's current crumb unless `breadcrumb.currentField` names another field. The type label SHALL
show as the eyebrow when it differs from that name. An empty, missing or object value SHALL fall back to the display
name. Without `titleField` the page SHALL render as before.

#### Scenario: An invoice named by its number

- **GIVEN** an invoice whose `@self.name` is "Debiteurenfactuur" and whose `number` is "F-2026-0001", on a page with `titleField: "number"`
- **WHEN** the page loads the invoice
- **THEN** the heading reads "F-2026-0001"

#### Scenario: An empty field

- **GIVEN** the same page and an invoice without a number
- **WHEN** the page loads it
- **THEN** the heading reads the display name, as without `titleField`

### Requirement: A header action can take its label from the record

A detail page header action that declares `labelFrom` SHALL show, as its label, the value at that path in the record's
context, a string or a language map read in the user's language. When the path answers nothing it SHALL keep its
declared `label`.

#### Scenario: A complaint names its session act
- **GIVEN** a header action `{ id: plan-session, label: Plan a session, labelFrom: @context.caseType.sessions.0.actionLabel }`
- **AND** a complaint whose case type's first session has `actionLabel` `{ nl: Hoorgesprek plannen, en: Schedule hearing }`
- **WHEN** an English reader opens the complaint
- **THEN** the action SHALL read "Schedule hearing"

#### Scenario: Nothing at the path
- **WHEN** the path answers nothing
- **THEN** the action SHALL read its declared label

### Requirement: A header count can read a named entity source

The v2 manifest schema SHALL accept a `headerMetaCounts` entry `{ entitySource }` naming one of the entity sources a
page can read, besides `{ register, schema, filter? }`, and SHALL refuse an entry that mixes the two or names an unknown
source.

#### Scenario: DqTenant header

- **GIVEN** `headerMetaCounts: { organisations: { entitySource: "organisations" } }`
- **THEN** the manifest validates, and the header reads "een van 6 organisaties op deze omgeving"

### Requirement: The header meta line can name who changed the record last

With `headerMetaLastChange` CnDetailPage SHALL read the newest create or update entry of the record's audit trail and
offer it to the `headerMeta` template as `_lastChange`. Without it the page SHALL not read the trail. A failed read SHALL
leave the `_lastChange` tokens empty.

#### Scenario: DqZaaktype

- **GIVEN** `headerMeta: "last changed {_lastChange.created|date} by {_lastChange.userName}"` and `headerMetaLastChange: true`
- **AND** the newest update entry is Lars de Koning's on 2 October
- **THEN** the meta line reads "laatst gewijzigd 2 okt door Lars de Koning"

### Requirement: A header line can depend on the record

The detail page SHALL read `headerMetaWhen` as a list of `{ when, text }`, `when` a local `visibleWhen` condition on
the record. The first entry whose condition holds SHALL give the header line, filled from the record like
`headerMeta`. When no entry holds, or without the list, the line SHALL be `headerMeta`.

#### Scenario: Board PqOfferte

- **GIVEN** `headerMeta` "prices excl. VAT" and an entry for `status` draft reading "not sent yet · prices excl. VAT"
- **WHEN** a draft quote is shown
- **THEN** its header line reads "not sent yet · prices excl. VAT"
- **AND** an accepted quote's line reads "prices excl. VAT"

### Requirement: The header widget can stand aside for a tab

The widget named by `headerWidget` SHALL NOT render in the header while a body tab named in its definition's `notTabs`
is open, and, when its definition has `tabs`, SHALL render only beside those tabs. It SHALL NOT render in the body grid
instead. Edit mode SHALL show it.

#### Scenario: DqZaakAssistent

- **GIVEN** the case page's `case-stages` header widget declares `notTabs: ["ai-oversight"]`
- **WHEN** the handler opens AI-toezicht
- **THEN** the header shows no stages bars and the body grid does not hold them either

### Requirement: A knowledge-base search on a detail page sits in a titled card

On a detail page card surface a `kb-search` widget SHALL be drawn inside the host's titled card with its manifest title.

#### Scenario: PqKlant Kennisbank

- **THEN** "Kennisbank" heads one side card holding the search field and its suggestions

### Requirement: The record may name the field its stages are keyed on

When the value `nextStep.stagesFrom` reads is an object with `stages` and a non-empty string `field`,
CnDetailPage SHALL read the "what now" card's stage for that record from `field` instead of
`nextStep.field` / `stageField`. A bare stages map, an object without `field`, or no value at the path
SHALL keep the declared field. `primaryActionByStage` SHALL keep reading `stageField`.

#### Scenario: A complaint's hearing has its own card

- **GIVEN** `nextStep: { stagesFrom: "@context.caseType.nextStep", stages: {…} }`, `stageField: "statusRole"`, and a case type whose `nextStep` is `{ field: "statusStage", stages: { hoorgesprek: {…} } }`
- **WHEN** a case of that type with `statusRole: "in-progress"` and `statusStage: "hoorgesprek"` opens
- **THEN** the card is the case type's `hoorgesprek` stage

#### Scenario: A bare map keeps the declared field

- **GIVEN** a case type whose `nextStep` is a bare stages map
- **WHEN** a case of that type opens
- **THEN** the card's stage is read from the declared field, as before

### Requirement: The board look draws the primary button last

In the board look a detail page's primary button SHALL stand at the end of the header row, after the quick actions, Edit, the buildiq square and the Actions menu. It SHALL stay first in the reading and tab order. The Nextcloud look SHALL be unchanged.

#### Scenario: the portal page on its notices tab
- GIVEN the portal page with the quick action Website bekijken and the primary action Nieuwe mededeling
- WHEN the notices tab is open in the board look
- THEN the header reads Website bekijken, Bewerken, the buildiq square, Meer, Nieuwe mededeling

### Requirement: The record's primary stays in the header beside a next-step card

While a "what now" card shows, the primary act a record names through `primaryActionFrom` SHALL be
drawn as a primary button at the end of the header row, and the card SHALL keep the stage's own
primary action. Without a card the record's act SHALL stay the page's primary button. The act SHALL
be drawn once.

#### Scenario: A complaint in a stage with a card

- **GIVEN** a case whose case type names Record finding as its primary act, in a stage whose card names Next step
- **WHEN** a handler opens the case
- **THEN** the header row SHALL end with Record finding as a primary button
- **AND** the card SHALL show Next step
- **AND** Record finding SHALL NOT be a quick action or an entry of the Actions menu

#### Scenario: No card

- **GIVEN** the same case in a stage without a card
- **WHEN** a handler opens the case
- **THEN** Record finding SHALL be the page's primary button, as before

#### Scenario: Hidden by its own condition

- **GIVEN** the record's primary act is hidden by its own `visibleWhen`
- **WHEN** the card shows
- **THEN** the header SHALL draw no record primary and the card SHALL show the stage's action

### Requirement: A self-titled library widget stands in a card on a card surface

The detail widget host SHALL draw a library widget whose registry entry owns its title and asks for `chrome: "card"` inside an untitled card on a card surface (a tab stack, the side column). In bare chrome and in a body grid cell it SHALL draw it bare.

#### Scenario: retention in a tab stack
- **GIVEN** a tab stack whose first widget is `retention`
- **WHEN** the tab opens
- **THEN** the retention widget SHALL stand in a card without a second title row

### Requirement: A side card can stand aside for a tab

A side column entry with `notTabs` SHALL NOT show while one of those body tabs is open, and SHALL show beside every
other tab (subject to `tabs` and `visibleWhen`). Edit mode SHALL show it.

#### Scenario: DqZaakAssistent

- **GIVEN** the generic case side cards declare `notTabs: ["ai-oversight"]`
- **WHEN** the handler opens AI-toezicht
- **THEN** the side column holds only the Assistent card

### Requirement: A listed side column keeps its order in the board look

When `sideColumnFrom` yields a non-empty list of ids, the side column SHALL show those entries in the listed order in the board look too; the board ranking (a notice first, the History card last) SHALL apply only to the declared column.

#### Scenario: Melding Jeugdwet

- GIVEN a case whose case type lists `side-special-data-health, side-social-consent, side-social-people, side-social-history, case-banner-stack`
- WHEN the case page is shown in the board look
- THEN the History card stands above the Status card

#### Scenario: Nothing listed

- GIVEN a case type that lists no side cards
- WHEN the case page is shown in the board look
- THEN a notice stands first and the History card last

### Requirement: The stage primary button draws its action's icon

When the record's stage names a primary action (`config.primaryActionByStage`) that declares an MDI `icon`, the primary button SHALL draw that icon before its label. An action without an icon SHALL keep the plain button.

#### Scenario: A quote in draft offers Send to client with its icon
- **GIVEN** a detail page with `primaryActionByStage: { draft: "send-quote" }` and a header action `send-quote` with `icon: "SendOutline"`
- **WHEN** the record's status is `draft`
- **THEN** the primary button SHALL read "Send to client" and draw the SendOutline icon

@e2e exclude A rendering rule covered by the component test; no flow changes.

### Requirement: A pinned tab stays when a record picks its tabs

A tab of a `tabs` widget declared with `pinned: true` SHALL be drawn even when the list `tabsFrom` reads leaves it out.
It SHALL stand right after the nearest tab declared before it that the pick kept, or first when the pick kept none of
those. A pinned tab the list names SHALL take its place in the list as any picked tab does.

#### Scenario: A tab drawn for a case type shows beside the tabs the case type picks
- **GIVEN** a case page whose tabs are Overview, Progress (`pinned: true`), Files and History, and a case type that picks `overview`, `files` and `history`
- **WHEN** a reader opens a case of that type
- **THEN** its tabs SHALL read Overview, Progress, Files, History

### Requirement: A record can name the tabs it picks

An entry of the list `tabsFrom` reads MAY be `{ id, label }`. The tab SHALL keep its place in the pick and SHALL show
that label, a string or a language map read in the user's language. A plain id entry SHALL keep the tab's own label.

#### Scenario: A grant names its tabs as the board does
- **GIVEN** a case type whose `tabs` are `overview`, `{ id: case-files, label: { nl: Documenten, en: Documents } }` and `{ id: case-grant-decisions, label: { nl: Besluiten, en: Decisions } }`
- **WHEN** an English reader opens a case of that type
- **THEN** its tabs SHALL read Overview, Documents, Decisions

### Requirement: A widget card can carry a subtitle

A widget card on a detail page SHALL draw the widget's `subtitle` (or its content's) as a muted line under its title,
through the host's translate. Without one it SHALL draw none.

#### Scenario: DqZaakAssistent

- **GIVEN** the case's activity list declares a subtitle
- **THEN** "Elke suggestie wordt vastgelegd, ook als niemand hem gebruikt" stands under its title

### Requirement: A stage action can follow the open tab

A detail page SHALL draw the stage's primary action as a header button only beside the tabs its `tabs` allow and not beside the tabs its `notTabs` names; it SHALL stay reachable in the Actions menu.

#### Scenario: the AI oversight tab
- **GIVEN** a stage action "Next step" with `notTabs: ["ai-oversight"]` and a "what now" card that stands aside there too
- **WHEN** the handler opens the AI oversight tab
- **THEN** the header SHALL not show "Next step"

### Requirement: A detail page can draw its tab strip in the header

A detail page with `tabsInHeader` SHALL draw the tab strip of its first `tabs` widget as the last row of its header, each tab with its label and count, the open tab marked selected. Choosing a tab there (click, arrow keys, Home, End) SHALL open that tab in the widget. While the header draws the strip the widget SHALL NOT draw its own; without `tabsInHeader`, or when the widget is gone, the header SHALL draw no strip and the widget SHALL keep its own.

#### Scenario: A company's tabs in its header card
- **GIVEN** the kvk company page with `tabsInHeader` and a tabs widget with Overzicht, Vestigingen (countField establishments) and Functionarissen (countField officers)
- **WHEN** it renders Groenwerk Van Dijk B.V. with one establishment and two officers
- **THEN** the header card SHALL end with the strip "Overzicht", "Vestigingen 1", "Functionarissen 2" with Overzicht selected, as kvk/DqCompany draws it
- **AND** the body SHALL show the Overzicht panel without a second strip

#### Scenario: Opening a tab from the header
- **WHEN** the reader clicks "Functionarissen" in the header strip
- **THEN** the widget SHALL show the Functionarissen panel and the header SHALL mark that tab selected

### Requirement: The header strip keeps overflow tabs under More

A detail page with `tabsInHeader` SHALL draw a tab the `tabs` widget marks `overflow` (by `overflow: true`, `hideEmpty`
or `maxVisibleTabs`) not in the header strip but as an entry of a More menu at the strip's end, named by the widget's
`moreLabel`, else "More", each entry reading its label and its count in brackets. Choosing an entry SHALL open that
tab in the widget; while it is open it SHALL be drawn in the strip, selected, and the arrow keys, Home and End SHALL
move only between the tabs drawn in the strip. With no tab marked `overflow` there SHALL be no More menu.

#### Scenario: A lead's six board tabs across the header card (board zuidwaard/PqLead)
- **GIVEN** pipelinq's lead page with `tabsInHeader` and a tabs widget with Overzicht, Offerte, Contactmomenten, Taken, Bestanden, Historie and eight tabs marked `overflow`, `moreLabel` "Meer"
- **WHEN** it renders at 1440 px
- **THEN** the header card SHALL end with the six tabs and their counts across the full main width, and "Meer" after them listing the eight others
- **AND** no Acties button SHALL sit beside the strip

#### Scenario: Opening a tab from More
- **WHEN** the reader picks "Functionarissen (2)" under More
- **THEN** the widget SHALL show that panel and the strip SHALL draw "Functionarissen 2" selected, with no More left when no other tab is marked `overflow`

### Requirement: A detail header can draw labelled facts under the name

A detail page with `headerFacts` SHALL draw, under the record's name, each fact as a muted label and a bold value, side by side and wrapping, in the declared order. A fact's `text` SHALL be filled from the record as `headerLine` is, including `{path|postcode}` for a Dutch postcode with its space. A fact whose `when` does not hold, or whose template fills no token, SHALL be left out, and a page without facts SHALL draw no list.

#### Scenario: A company's facts
- **GIVEN** a company page with `headerFacts` for KVK-nummer `{kvkNumber}`, Hoofdvestiging `{establishments.0.identifier}` and Bezoekadres `{address.streetName} {address.houseNumber}, {address.postcode|postcode} {address.place}`
- **WHEN** it renders Groenwerk Van Dijk B.V.
- **THEN** the header SHALL read "KVK-nummer 90733105", "Hoofdvestiging 990000733101" and "Bezoekadres Veenbloemweg 5, 3812 ZX Amersfoort" under the name, as kvk/DqCompany draws it

### Requirement: A detail header can draw its fields as one plain line

A detail page with `headerFieldsPlain: true` SHALL draw its header fields as one line of muted text with a middle dot between the values and no chip frames. A header field with a `text` template SHALL show that template filled from the record, as `headerMeta` fills it, and SHALL show nothing when no token has a value. A steps field whose `widgetProps.text` is set SHALL show that template with `{current}`, `{total}` and `{name}` filled as its visible label, while the screen-reader sentence keeps the full facts. Both templates SHALL go through the page's translate function.

#### Scenario: The KVK case header line
- **GIVEN** a case page with `headerFieldsPlain: true` and `headerFields: ["identifier", { key: "step", format: "steps", widgetProps: { ..., text: "stap {current} van {total}" } }, { key: "assignee", text: "behandelaar {assignee|user}" }]`
- **WHEN** it renders case HR-2026-0349 on step 4 of 5, assigned to Lotte de Graaf
- **THEN** the pills row SHALL read "HR-2026-0349 · stap 4 van 5 · behandelaar Lotte de Graaf" as kvk/DqCaseAnnualAccounts draws it

#### Scenario: Nothing declared
- **GIVEN** a detail page without `headerFieldsPlain` and without `text` on its fields
- **THEN** the header fields SHALL render as chips, as before

### Requirement: A header action can gate on the page's context records

A detail page's header action SHALL be able to gate its `visibleWhen` on `@context.<name>.<path>`: the records the page's
conditions name, such as the case type. While those records are not read, the action SHALL stay hidden.

#### Scenario: DqSociaalDomein

- **GIVEN** a Melding Jeugdwet case whose case type has category "Jeugdhulp" and lists `plan-case-meeting` as a quick action
- **THEN** "Overleg plannen" shows in the case header
