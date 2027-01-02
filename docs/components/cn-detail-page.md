---
sidebar_position: 3
---

import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnDetailPage.md'

# CnDetailPage

A generic detail/overview page component. The simpler counterpart to CnIndexPage — designed for pages that display statistics, charts, card grids, or other detail content without multi-object tables or CRUD dialogs.

**Wraps**: NcEmptyContent, NcLoadingIcon, NcButton (from @nextcloud/vue), CnIcon

## Try it

<Playground component="CnDetailPage" />

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | `''` | Page title |
| `titleTemplate` | String | `''` | A line the header names the record by, built from its fields (manifest `config.titleTemplate`, `"Shift {floatAt\|date}, {drawer}"`), in the host's translation. Wins over `titleField`; a template with an empty field falls back to it. |
| `cardButtons` | String | `'compact'` | How tall the labelled buttons in the page's card title rows stand in the board look: `compact` (34px, setting and case-type pages) or `regular` (the 40px control height, as the case page's tab cards draw them, DqZaakContact "Live gesprek"). Manifest `config.cardButtons`. |
| `gridFloat` | Boolean | `true` | GridStack's `float` for the body grid (manifest `config.gridFloat`). True keeps every widget on its authored row; false packs widgets upward, so a size-to-content widget ends at its content and the one below closes up (DqHandhaving: the violation card sits 20px under the matrix). |
| `description` | String | `''` | Optional subtitle shown below the title |
| `icon` | String | `''` | MDI icon name (rendered via CnIcon) |
| `iconSize` | Number | `28` | Icon size in pixels |
| `loading` | Boolean | `false` | Loading state |
| `loadingLabel` | String | `'Loading...'` | Message shown during loading |
| `sidebar` | Boolean \| Object | `false` | Sidebar configuration. Accepts EITHER the legacy Boolean form (deprecated) OR the new Object form mirroring `CnIndexPage.sidebar`. See [Sidebar config object](#sidebar-config-object) below. |
| `band` | Array | `[]` | A row of widgets across the whole page, above the body and the side column (manifest `config.band`). Each entry is a widget id from `widgets`, a widget definition, or `{ widgetId, span, chrome }`: `span` is the entry's share of the row in twelfths (default 12), and `chrome` is `card` or `bare` (a banner defaults to bare). Each entry follows its `visibleWhen`. |
| `bandDensity` | String | `''` | The band's density (manifest `config.bandDensity`). `compact` (board look) keeps 12px between tiles and 20px between rows, lets a tile shrink to 120px and draws a stacked stat as a small white tile (13px label over a 20px value), as boards PqKlant and PqOrganisatie draw their figures. |
| `pageFilters` | Array | `[]` | Page-level filters (manifest `config.pageFilters`), as on a dashboard: each writes its choice into the page's workspace context, which the widgets read through `@page.<key>` / `@workspace.<key>`. Drawn in the band, above its widgets (PtPortal "Periode"). |
| `sidebarOpen` | Boolean | `true` | Whether the sidebar starts open (only relevant when `sidebar` is active) |
| `objectType` | String | `''` | Object type slug passed to the sidebar (e.g. `'pipelinq_lead'`). Used by legacy direct mounts; manifest-driven detail pages prefer the `register` + `schema` pair below and let the page fuse them. |
| `objectId` | String\|Number | `''` | Object ID passed to the sidebar and (in schema-driven mode) to `objectStore.fetchObject`. |
| `register` | String | `''` | **Schema-driven mode** — OpenRegister register slug. When paired with `schema` (and `objectId`), the page fuses them into an internal `${register}-${schema}` object-type slug, registers it on the store, fetches the object + its schema via `useObjectStore`, and auto-renders `CnObjectDataWidget` + `CnObjectMetadataWidget` when the default slot is empty. `objectType` wins on collision so existing direct mounts stay untouched. |
| `schema` | String | `''` | **Schema-driven mode** — OpenRegister schema slug. See `register`. |
| `offlineTakeAlong` | Boolean | `false` | The manifest takes this page's register and schema along (`offline.takeAlong`; `CnPageRenderer` sets it). Offline, the page opens the record from the device with "You are offline. Downloaded at 08:14.", disables Edit and every menu action with "Not available offline.", and says when the copy expired. False: the offline database is never opened. See [Offline manifest](../integrations/offline-manifest.md). |
| `actionsFrom` | String | `''` | `openregister` offers in the header's Actions every action OpenRegister lists for the record (`GET /api/objects/{register}/{schema}/{id}/actions`) whose `surfaces` hold `header` or `detail-menu`. An action with inputs opens a dialog over its input schema, an unavailable one is disabled with the server's reason, and actions the reader may not run are absent. |
| `actionsInclude` | Array | `[]` | The action keys `actionsFrom` offers, in this order; empty offers all. |
| `entitySource` | String | `''` | Name a registered entity source that reads ONE record, for a record that is not a register/schema object (manifest `config.entitySource`). The same registry and name as CnIndexPage's `entitySource`: `organisations` reads the OpenRegister organisation whose uuid is `objectId` (`GET /apps/openregister/api/organisations/{uuid}`). The record feeds the header, pills, header fields, widgets and the `@objectId` / `@object.*` tokens exactly as a fetched object does; its `id` is the uuid. Wins over `register` + `schema`. A 403 or 404 shows the not-found state; an unknown name shows no record and warns. Refresh and `cn:page:refresh` re-read the record. |
| `sourceConfig` | Object | `null` | The config of a record source that takes one (manifest `config.sourceConfig`). With `entitySource: "endpoint"` the record comes from an app's own endpoint: `url` is an app path with `{id}` for the record id (`/apps/pipelinq/api/kassakoppeling/audit/{id}`), read with the session so the endpoint does its own authorization, and `recordPath` names where the record sits in the answer (the whole answer by default). `attach` puts other parts of the answer on the record, by record key and answer path (`{ "messages": "messages", "terms": "terms" }` beside `recordPath: "report"`), so a widget such as `conversation` or `facts` reads them like any field; a path the answer does not hold is left out. With `singleton: true` the url names the one record without `{id}` (`/apps/learniq/api/accessibility`), and the page reads it on a route without `:id`. A 403 or 404, or an answer without a record, shows the not-found state. |
| `hideEmpty` | Boolean | `false` | Hide valueless fields on the auto-rendered data widget (see [`CnObjectDataWidget`](./cn-object-data-widget.md)'s `hide-empty`). Set it from the manifest as `config.hideEmpty` for a **discriminated supertype** — one schema holding several variants, where each object only carries the fields its variant uses. A widget declaring its own `content.hideEmpty` still wins over this page-level default. |
| `createForm` | String | `'auto'` | **Create archetype switch (ADR-062).** Whether this page renders its OWN create form dialog when reached without an object id. Set from the manifest as `config.createForm`. `'auto'` (default) — heuristic: only when the page is schema-bound, has no object id (or the id `new`, so one route serves both creating and editing), and supplies no body of its own (no default slot, no grid layout). `'never'` — never render it; use when the body owns data entry (e.g. a CnObjectDataWidget or registry component already provides the form), which stops two form dialogs stacking. `'always'` — render it even when the page has a body, for a page that deliberately pairs custom content with a create form. The dialog is always the generic schema-driven `CnFormDialog`, so it follows the same OpenRegister/schema form rules (required, readOnly, enum/$ref, `visibleWhen`). |
| `includeFields` | Array | `null` | Fields the create and edit forms ask for, in this order. `null` asks for every property the schema declares. Same three keys as [`CnIndexPage`](./cn-index-page.md), so one manifest describes the record's form wherever it opens rather than the list page and the detail page each carrying their own. |
| `excludeFields` | Array | `[]` | Fields the create and edit forms never ask for. Applied after `includeFields`. |
| `fieldOverrides` | Object | `{}` | Per-field widget / label overrides for the create and edit forms, keyed by field name. Forwarded to [`CnFormDialog`](./cn-form-dialog.md). |
| `sidebarTabs` | Array | `[]` | Tab definitions for the host App's `CnObjectSidebar`. Forwarded via the injected `objectSidebarState`; mirrors `sidebar.tabs` / `sidebarProps.tabs` but lives at the top level so the manifest's `config.sidebarTabs` flows in directly. Empty array → the consumer's `CnObjectSidebar` falls back to its default tab set. |
| `sidebarProps` | Object | `{}` | Extra sidebar configuration forwarded to `CnObjectSidebar` (`register`, `schema`, `hiddenTabs`, `title`, `subtitle`, `tabs`). Set `sidebarProps.tabs` to an open-enum tab array to drive the host app's mounted `CnObjectSidebar` from `manifest.json` — see [CnObjectSidebar custom tabs](./cn-object-sidebar.md#custom-tabs). The array flows through the existing `objectSidebarState` provide/inject channel. **Note:** when both `sidebar` (Object) AND `sidebarProps` set the same field, the Object form wins and a `console.warn` lists the conflicting fields once per component instance. |
| `error` | Boolean | `false` | Error state |
| `errorMessage` | String | `'An error occurred'` | Message shown in error state |
| `onRetry` | Function | `null` | Callback for retry button in error state. If null, no retry button shown. |
| `retryLabel` | String | `'Retry'` | Retry button text |
| `notFoundRoute` | Object\|String | `null` | Router location of the not-found state's back button. `null` sends the user to `/`. CnPageRenderer fills it with the index page the record was opened from (`_from`), else the index page on the same register and schema. |
| `notFoundRouteLabel` | String | `''` | Name of the `notFoundRoute` page, shown as "Back to \{page\}". Without it the button reads "Back to home". |
| `empty` | Boolean | `false` | Empty state |
| `emptyLabel` | String | `'No data available'` | Message shown in empty state |
| `statsTitle` | String | `''` | Title above the statistics table |
| `statsColumns` | Array | `[]` | Column defs for stats table: `[{ key: string, label: string, align?: 'left'\|'center'\|'right' }]` |
| `statsRows` | Array | `[]` | Row data for stats table (objects keyed by column keys; set `indent: true` for sub-row styling) |
| `maxWidth` | String | `'1200px'` | Maximum width of the page content |
| `columnOpts` | Object \| null | responsive table | **Responsive reflow for the body grid**, measured against the **grid's own width** rather than the window's — so a page rendered in a narrow container (a split pane beside a list) reflows even though the viewport is wide. Defaults to a single threshold — the authored **12 columns above 1000px, one stacked column at or below it** (`columnMax: 12`). There are deliberately no steps in between: `moveScale` rescales the authored geometry, so an intermediate count puts widgets at fractional positions nobody placed (a `gridWidth: 3` tile becomes 1 of 4), which reads as a broken page rather than a narrow one. 1000px is where a `gridWidth: 3` side panel drops under 250px — below its own title. With a **side column** (`sideColumn`) beside the grid, the default stacks at **600px** of grid width instead, because the side column takes about 320px and the grid it leaves is narrow even on a wide page: a row of small tiles (a KPI row of 5 or 6 stat tiles at `gridWidth: 2`) stays a row at about 790px. A `columnOpts` you pass yourself is used as given. Pass `null` for a fixed 12-column grid at every size. Note this is **not** `getDashboardColumnOpts()`, which sets `breakpointForWindow: true` and so cannot see a narrow container. |
| `lifecycleActions` | Object \| null | `null` | **Declarative lifecycle transitions.** When set, lists status-gated transitions in the header Actions menu driven by the object's `x-openregister-lifecycle`. `{ field?: 'status' }` fetches the allowed transitions live from OpenRegister's `/available-actions` endpoint; an explicit `{ transitions: [{ from, to, action, label, confirm?, variant? }] }` is filtered client-side by the object's current state. See [CnLifecycleActions](./cn-lifecycle-actions.md). |
| `inlineActions` | Number \| null | `null` | Set to **fold this page's own Edit button in with the header actions**, so it becomes an entry in the Actions menu rather than a button beside it. `null` keeps Edit standalone. The number caps nothing here — this page draws its header actions as Actions-menu entries (`display: "menu"`), where there are no buttons to cap; it remains [CnActionButtons](./cn-action-buttons.md)' `inline` count for a host that mounts that component in `buttons` mode. |
| `editInMenu` | Boolean | `false` | Puts this page's Edit in the Actions menu instead of a button, **in every look** (the board look ignores `inlineActions`). For a board whose header row draws only the record's own moves. |
| `relatedCollections` | Array | `[]` | **Declarative related-object list sections** rendered below the detail body. Each entry `{ title?, register, schema, filter?, columns?, sort?, limit?, rowRoute? }` renders a titled `CnObjectListWidget` scoped to this object via `@objectId` / `@object.<field>` tokens. See [CnRelatedCollections](./cn-related-collections.md). |
| `summaryAggregates` | Array | `[]` | **Declarative cross-schema summary chips** in the header. Each entry `{ label, register, schema, metric?, field?, filter?, format? }` runs one count/sum/avg over a related schema scoped to this object. See [CnSummaryAggregates](./cn-summary-aggregates.md). |
| `relationLinks` | Array | `[]` | **Declarative relation-link actions.** Each entry `{ label?, register, schema, fkField, labelField?, allowCreate?, title?, selectLabel? }` renders a button that opens a search-and-link modal which patches a foreign key on this object. See [CnRelationLinkModal](./cn-relation-link-modal.md). |
| `bodyWidgets` | Array | `[]` | **Declarative IN-BODY sections.** Each entry `{ id?, component, title?, props?, placement?, colSpan?, card? }` renders a REGISTERED host-app component as a titled section in the page **body** (not the sidebar), with the object/page context injected. `component` is a registry name resolved from the app's v2 `registry` (any kind exposing a `.component`, e.g. `kind:"section"` / `kind:"widget"`) or the legacy `customComponents` map — **no sidebar tab is required**. `props` values are token-resolved (`@objectId`, `@object.<field>`, `@workspace.<key>`, `@config.<key>`; unset optional `@…?` tokens are dropped). `placement` is `before-body` \| `after-data` \| `after-related` \| `end` (default `end`). `colSpan` (1–12) lays sections out on a grid when several share a placement. `card: true` draws the section in the same card as the grid's widgets. Instead of `component`, an entry may name a library widget `type` (`handoff`, `facts`, `field-list`, ...) with its `content`: it renders with the page's record, in the same placement and card. The loaded object + objectId are also `provide`d on `cnSectionContext` so a host component can inject them instead of taking props; its `setObject(object)` puts an object the section saved into the page, so the rest of the page shows it without a re-fetch. A section whose component can't be resolved, or that throws while rendering, degrades to an inline error and never breaks the page. See [CnBodySections](./cn-body-sections.md). |
| `appConfig` | Object | `{}` | **Page-level app config** exposed to declarative widget / section config via the **`@config.<key>` token** and `provide`d on `cnAppConfig`. Lets a stat widget's `format: { style: 'currency', currency: '@config.currency' }` format with a configured value (e.g. the reporting currency a setup wizard captures) instead of a hard-coded `EUR`, and an endpoint KPI's URL / params + filter values interpolate `@config.<key>`. A manifest renderer typically seeds it from `loadState(appId, 'config', {})`. Backwards-compatible: a literal `"EUR"` still works, and an unset required `@config.<key>` falls back to the format default. |
| `editConfirmLabel` | String | `''` | The edit form's save button (manifest `config.editConfirmLabel`), through the host translate. Empty keeps the form's own label. |
| `editEyebrow` | String | `''` | One short line over the edit form's title (PqTicketBewerken "Bewerken · PQ-2026-0417"), run through the host translate. Like the title and subtitle it may name the record with `{field}` tokens. Empty shows none. |
| `draftAppId` | String | `''` | The app a form draft belongs to, forwarded to every form this page opens as CnFormDialog's `draftAppId`, so what a user typed and did not save is kept and offered back under this app's key (manifest `config.draftAppId`). |
| `allowDraft` | Boolean | `false` | Offer "Save draft" on the create form, forwarded as CnFormDialog's `allowDraft`. On an edit form it is offered only while the record is still a draft (manifest `config.allowDraft`). |
| `draftField` | String | `'isDraft'` | The boolean property that marks a record as a draft, CnFormDialog's `draftField` (manifest `config.draftField`). |
| `headerActionsBelow` | Boolean | `false` | The header buttons on a row of their own under the title (manifest `config.headerActionsBelow`), instead of beside it. |
| `headerFieldsPlain` | Boolean | `false` | Draw `headerFields` as one plain line of muted text with a middle dot between the values, no chip frames (manifest `config.headerFieldsPlain`), as the KVK case boards draw "HR-2026-0412 · stap 4 van 5 · behandelaar Sanne Verhoeven". A field's `text` template ("behandelaar \{assignee|user}") and a steps field's `widgetProps.text` ("stap \{current} van \{total}") shape the values. |
| `layoutLeaf` | String | `''` | Leaf id of a page-layout provider (manifest `config.layoutLeaf`), for example `buildiq-page-layout`. Once the record has loaded the page reads `{layoutApiBase}/objects/{register}/{schema}/{id}/integrations/{layoutLeaf}`, again when the record changes, and lets the first answered layout replace part by part: `header.fields` replaces `headerFields`, `tabs` (`{ id, label }`) sets the order and labels of `sidebarTabs` and drops the tabs it does not name (an undeclared id is skipped with a console warning), `widgets` replaces the body widgets on a grid derived from each widget's own `gridX`/`gridY`/`gridWidth`/`gridHeight`, else the manifest placement for that id, else a full-width row. A part the answer does not carry keeps the manifest's. Empty makes no request; a 404, an error or `items: []` renders the manifest unchanged and shows nothing. |
| `layoutApiBase` | String | `'/apps/openregister/api'` | API base the `layoutLeaf` read goes through, the same base `CnIntegrationCard` reads leaves from. |
| `headerActionsBelowWhen` | Object | `null` | A local `visibleWhen` (manifest `config.headerActionsBelowWhen`): the header buttons sit under the title only for the records it holds for, so one page follows two boards (kvk/DqCaseAnnualAccounts below, kvk/DqCaseSoleProprietorship on the pills row). `headerActionsBelow: true` keeps them below for every record. |
| `breadcrumbPlacement` | String | `'row2'` | Where the board look draws the breadcrumb (manifest `config.breadcrumbPlacement`): `'row2'` in the header's second row beside the pills, as DqZaak draws it, or `'above'` on a line of its own above the header, as the KVK detail boards draw it. The Nextcloud look always draws it above. |
| `headerLine` | String \| Array | `''` | A line under the record's name filled from the record (manifest `config.headerLine`): a template like `headerMeta`'s, or `[{ when?, text }]` where the first entry whose local `visibleWhen` holds (or that has no `when`) gives the template. Nothing is drawn when no entry holds or no token has a value. |
| `headerFacts` | Array | `[]` | Labelled facts under the record's name (manifest `config.headerFacts`): `[{ key?, label, text, when? }]`, a muted label and a bold value each, side by side (kvk/DqCompany: KVK-nummer, Hoofdvestiging, Bezoekadres). `text` is a template like `headerLine`'s, `{path\|postcode}` included; a fact whose `when` fails or whose template fills nothing is left out. |
| `tabsInHeader` | Boolean | `false` | Draw the tab strip of the body's `tabs` widget at the foot of the header card (manifest `config.tabsInHeader`), across the card's full width above the body and the side column, as kvk/DqCompany draws it. The widget keeps its panels and its open tab; every tab is drawn in that strip and the widget's Actions menu beside the strip is not. Colours: `--cn-detail-header-tab-line`, `--cn-detail-header-tab-active-color`, `--cn-detail-header-tabs-rule`; `--cn-detail-header-tabs-inset` is the card's side padding the strip reaches across. |
| `headerTile` | Object | `null` | `{ icon, when? }` (manifest `config.headerTile`): a 64px tile with that icon beside the record's name, as kvk/DqCompany draws the company's building. Colours: `--cn-detail-header-tile-background`, `--cn-detail-header-tile-color`. |
| `headerStateWhen` | Array | `[]` | `[{ when, state }]` (manifest `config.headerStateWhen`): every entry whose local `visibleWhen` holds adds `cn-detail-page__header--state-<state>` to the header and the name to its `data-header-state`, so a theme can draw, say, a late case's top line red. |

## The action model

A record page can carry forty actions in one menu, and then nobody finds the one they need. These keys put the actions on four levels. Each is opt in, so a page that sets none of them renders as before.

| Level | Where | Key |
|-------|-------|-----|
| 1. The next step | One primary button. Its label follows the record's stage. | `primaryActionByStage` |
| 2. Quick actions | At most three buttons that are always visible. | `quickActions` |
| `quickActionsFrom` | String | `''` | A field path, read like a `visibleWhen` field, whose list of `headerActions` ids picks this record's quick actions in that order (manifest `config.quickActionsFrom`, e.g. `@context.caseType.quickActions`, so a case type names the actions its cases need most). Only declared header actions are taken: an id nobody declares, or an action written out in the data, is dropped. An empty or missing list keeps `quickActions`. |
| `primaryActionFrom` | String | `''` | A field path, read like a `visibleWhen` field, naming the declared header action drawn as this record's primary button (manifest `config.primaryActionFrom`, e.g. `@context.caseType.primaryAction`, so a case type picks the act its cases lead with). Only an id of `headerActions` is taken, and only while that action's own `visibleWhen` shows it, so the data never widens who may act; otherwise the stage's primary action and `primaryAction` stay. `quickActionsFrom` also takes a list of paths, read in order: the first that names a declared action wins. |

A header link (`href`) fills record tokens in its address: `@object.<field>`, and a path under `@self` such as `@object.@self.uri`, whose `|origin` filter keeps only `https://host:port` (`@object.@self.uri|origin/index.php/apps/opencatalogi/publications/@object.id`). A link with a token that stays empty is not shown, rather than pointing at a broken address. The same holds for the page's primary action link. A literal `href` is used as written.

A header action may also carry `labelFrom`: a field path, read like a `visibleWhen` field (`@context.caseType.sessions.0.actionLabel`, `@object.kind`), whose value, a string or a language map read in the user's language, the action shows as its label. A path that answers nothing keeps the declared `label`, so a case type can name the act its own way ("Schedule hearing" for a complaint's session) without the page declaring one action per case type.

| `transitionActionsFrom` | String | `''` | A field path, read like a `visibleWhen` field, whose list of `{ id, label, to \| transition, reason?, icon?, successMessage?, variant? }` entries joins this record's header actions as actions of type `transition` (manifest `config.transitionActionsFrom`, e.g. `@context.caseType.transitionActions`, so a case type declares its own lifecycle buttons; `variant` styles the button like any header action's, e.g. `error-outline` for a refusal). Only `transition` actions are ever built from record data; an id the page declares itself wins. `quickActionsFrom` and `primaryActionFrom` can name these ids. |
| 3. The rest | The overflow menu, in named groups. | `group` on a header action |
| 4. Admin actions | The last group of that menu, for admins only. | `adminOnly` on a header action |

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `primaryActionByStage` | Object \| null | `null` | Map from a stage value to the page's primary action. A value is an action in the `headerActions` shape, or the id of a declared header action. A stage without an entry falls back to `primaryAction`. The action's `primaryLabel` (a `headerMeta`-style template such as `"Call {phone}"`) is what the button says, filled from the record; it falls back to `label`. |
| `stageField` | String | `'status'` | Dot-path to the field that holds the record's stage. Read by `primaryActionByStage` and `nextStep`. |
| `quickActions` | Array | `[]` | Always visible header buttons. At most three render. An entry is an action object or the id of a declared header action, which then leaves the menu. `{ id, tabs?, notTabs? }` is a button only beside those body tabs and stays in the menu on the others. A button takes its action's `variant`: `primary`, `tertiary`, `error`, `outline` (white, primary-coloured border and label) or `tonal`; anything else is secondary. |
| `actionsMenu` | Object \| null | `null` | `{ showRefresh?, showHelpLinks?, showMarkUnread?, showOpenSidebar?, label? }`. `showRefresh: false` removes Refresh. `showHelpLinks: false` removes Request a feature, Report a bug and Documentation. `showMarkUnread: false` and `showOpenSidebar: false` remove those built-in entries (DqZaakMeer draws neither). `label` names the menu. In the board look each `adminOnly` entry carries a muted "admin" tag at the end of its row ("beheerder"). |
| `nextStep` | Object \| null | `null` | The "what now" card above the body: `{ field?, stagesFrom?, stages: { <stage>: { title?, checklist, after? } } }`. `stagesFrom` is a field path read like a `visibleWhen` field (`@context.caseType.nextStep`): when it holds a stages map, or an object with `stages`, that map replaces `stages` for the record, so each case type keeps its own stage texts; otherwise `stages` stays. An object with `stages` may also name `field`, the dot-path its stages are keyed on (a complaint whose steps share a status role keys them on the status's own stage). `tabs` / `notTabs` tie the card to body tabs as they do a side card. See [CnNextStepCard](./cn-next-step-card.md). |
| `typePill` | Object \| null | `null` | A pill above the title: `{ field, colorMap?, labels?, variant?, resolve? }`, rendered through [CnStatusBadge](./cn-status-badge.md). With `resolve: { register, schema, labelField? }` the field holds the id of a record of that schema, and the pill shows that record's label ("Woo-verzoek" for a case type uuid), looked up with the index tables' reference-label resolver; the label also keys `colorMap`. |
| `statusPill` | Object \| null | `null` | A second pill, same shape, for where the record stands. A pill's label can name the record's fields: `"Version {version} published"` reads "Version 4 published"; an empty field is left out. |
| `headerFields` | Array | `[]` | Fields shown as chips under the title (manifest `config.headerFields`). Each entry is a property key, or `{ key, format, labelField, labelTemplate, colorField, warnWhenPast, text }` (`text`: a template filled from the record as `headerMeta` is, shown instead of the value); `format` is `text` (default), `mono`, `badge`, `user` or `date`. A `$ref` value shows `labelTemplate` filled from the referenced object (`{firstName} {lastName}`) when it gives text, else `labelField`, and falls back to the raw id in mono; a badge maps `colorField` (`success`, `warning`, `error`, `info`, `neutral`) to a variant; `warnWhenPast` gives a past date the error variant. An empty value shows no chip, a page without the key shows no row. Each chip reads "Title: value" to a screen reader, and the row prints as plain text. |
| `sideColumn` | Array | `[]` | A column of cards beside the body. An entry is a widget definition or the id of a widget in `widgets`. An entry with `visibleWhen` shows only while it holds for the record and the `visibilityContext` records, exactly as a grid widget (local fields, `@context.<name>.*`, endpoint and source conditions); edit mode shows them all. An entry with `tabs` (ids of the body's `tabs` widget tabs) shows only while one of those tabs is open, so the column follows the tab (DqZaaktypeVelden: the option list and the parent type beside Velden); edit mode shows them all. |
| `sideColumnFrom` | String | `''` | A field path, read like a `visibleWhen` field, whose value picks the side column and its order for this record, e.g. `@context.caseType.sideCards`. A non-empty list of ids keeps those `sideColumn` entries in that order and leaves the rest out; each still follows its own `visibleWhen`, and an id that names no entry is skipped. Any other value keeps `sideColumn` as declared; edit mode shows them all. |
| `sideColumnOrder` | String | `'board'` | The side column's order in the board look. `board` puts a notice first and the History card last; `declared` keeps the order of `sideColumn`, for a board that draws History on top. |
| `tabsFrom` | String | `''` | A field path, read like a `visibleWhen` field, whose list of tab ids picks the tabs of the page's `tabs` widgets and their order for this record: `@context.caseType.tabs` reads the list a case type keeps (DqAanbesteding: Inschrijvingen, Publicaties, Bestanden, Historie). A tab's id is its `id`, else its `widgetId`, or the string entry. An empty or missing list keeps the declared tabs; edit mode shows them all. An entry may be `{ id, label }` to rename that tab for this record (a string, or a language map read in the user's language). A tab declared `pinned: true` stays when the pick leaves it out, right after the picked tab declared before it (a tab an app adds for this record, such as a layout an administrator drew for the case type). |
| `notFoundReasons` | Object | `null` | What the not-found state says, by the reason an `entitySource: "endpoint"` answered its 404 with (manifest `config.notFoundReasons`): `{ reasonPath?, messages, default? }`. `reasonPath` is where the reason sits in the answer (`reason` by default), `messages` maps a reason to its text, `default` is said for a reason not listed or an answer with no body. The texts go through the app's translate; without a `default` the library's own not-found text shows. |
| `verbEndpoints` | Object | `null` | App routes that replace a record source's own route for a verb, by verb id (manifest `config.verbEndpoints`), such as `{ "complete": "/apps/dossiq/api/case-tasks/{id}/complete" }` for an app that checks something of its own before the engine completes the task. `{id}` is the record id. Only read with `entitySource`. A record source's verbs are drawn as header buttons, or listed in the Actions menu when the source marks them `menu`. A verb with a `form` (`{ schema, item, fieldOverrides? }`) asks for values first: the page opens that form, sends only its fields to the source and redraws from the record the source keeps; a refusal shows in the form. The `tasks` source offers Edit this way on an open task, saving title, description, due date and priority through `PATCH /api/flow-tasks/{uuid}`, where the engine decides who may. |
| `accessPurpose` | Object | `null` | Ask for a purpose before the record opens (manifest `config.accessPurpose`): `{ when, options, url, title?, description? }`. `when` is a `visibleWhen` condition on the record and its `visibilityContext` records; `options` are the purposes offered (`{ value, label }`; "Other" with a written purpose is always added); `url` is the app endpoint that records the purpose (POST `{ purpose, note }`, `{objectId}` filled in). Nothing of the record shows until the endpoint accepts, and the same record is not asked again in the same browser session. A refusal keeps the record closed. `closedTitle`, `closedDescription` and `closedAction` replace the wording of the closed page shown after the dialog is cancelled (translated through `cnTranslate`). `null` asks nothing. |
| `isAdmin` | Boolean \| null | `null` | Whether the viewer administers this instance, for `adminOnly` actions. `null` reads it from Nextcloud. |

### The next step follows the stage

```json
"config": {
  "stageField": "status",
  "primaryActionByStage": {
    "ontvangen": { "id": "take-on", "label": "Take on", "type": "api-call", "method": "POST", "url": "/apps/dossiq/api/cases/@objectId/claim", "refresh": true },
    "in_behandeling": "continue-review",
    "besluit": "record-decision"
  }
}
```

The button is dispatched the same way a header action is: the same dialogs, the same toast, the same `visibleWhen`. An action named by id leaves the menu while it is the button. The skip link at the top of the page lands on it. When the stage's action is hidden by its own `visibleWhen`, the page falls back to `primaryAction`.

Stage keys are matched exactly first, then ignoring case.

### Quick actions

```json
"quickActions": ["message", "document", "log-contact"]
```

Keep them the same on every record of a type, so a handler finds them without looking. A fourth entry is dropped, and the manifest schema refuses it.

A tab can leave some out. Name the action by id with `tabs` (only beside these tabs) or `notTabs` (not beside these); on the other tabs it is in the Actions menu. `nextStep` takes the same two keys.

```json
"quickActions": ["message", { "id": "document", "notTabs": ["ai-oversight"] }],
"nextStep": { "notTabs": ["ai-oversight"], "stagesFrom": "@context.caseType.nextStep" }
```

### Groups and admin actions in the menu

```json
"headerActions": [
  { "id": "hand-over", "label": "Hand over to team", "type": "open-modal", "target": "HandOverDialog", "group": "Case" },
  { "id": "extend-term", "label": "Extend term", "type": "open-modal", "target": "ExtendTermDialog", "group": "Case" },
  { "id": "withdraw", "label": "Withdraw publication", "type": "api-call", "url": "/apps/dossiq/api/cases/@objectId/withdraw", "group": "Publication" },
  { "id": "raw-data", "label": "Raw data", "type": "open-modal", "target": "RawDataDialog", "adminOnly": true }
]
```

Ungrouped actions come first. Each group follows under a caption, in the order the groups first appear. `adminOnly` actions form the last group, titled "Administration", and only an instance admin sees them.

`adminOnly` hides a control. It does not protect anything: the endpoint behind the action decides who may call it.

### A link in the menu

```json
"headerActions": [
  { "id": "connections", "label": "Add integration", "href": "/apps/integriq/connections?app=stackiq" },
  { "id": "guide", "label": "Integration guide", "href": "https://example.org/guide", "target": "_blank" }
]
```

An action with `href` is a real link (`<a href>`) in the Actions menu, and as a quick or primary action button, so it can be opened in a new tab or copied. An instance path (leading `/`) goes through `generateUrl()`, an absolute `http(s)`, `mailto:`, `tel:` or `//host/...` URL is used as written. It opens in place unless `target` is `"_blank"`, and it is never dispatched, so it carries no `handler`; as the primary button it emits no `primary-action`. The Actions menu lists top-level actions only, so a `children[]` entry does not render here, link or not. See [CnIndexPage](./cn-index-page.md#header-actions-that-are-links-href) for the full rules.

### Help links out of the record

```json
"actionsMenu": { "showRefresh": false, "showHelpLinks": false, "label": "More" }
```

Use this when your app offers Request a feature, Report a bug and Documentation in its own help menu. The record's menu then holds the record's actions and nothing else. Leave a key out and that part stays as it is.

### What now

```json
"nextStep": {
  "stages": {
    "in_behandeling": {
      "title": "What now? Step 2: handling",
      "after": "Then: step 3, decision",
      "checklist": [
        { "label": "Confirm receipt to the resident", "doneField": "receiptConfirmedAt" },
        { "label": "Review the documents", "doneWhen": { "field": "openDocuments", "op": "eq", "value": 0 } },
        { "label": "Draft the decision", "doneField": "decision" }
      ]
    }
  }
}
```

The card renders above the body and the side column. While it shows, the primary button sits inside it, next to the checklist that explains it, and not in the header as well. A stage without an entry shows no card and the button stays in the header.

An item's label can name record fields and the answer of a stage `source` endpoint (`{@source.submissions} bids received`); see [CnNextStepCard](./cn-next-step-card.md#counts-in-a-checklist-item).

### Pills above the title

```json
"typePill": { "field": "caseTypeName", "variant": "error" },
"statusPill": {
  "field": "status",
  "colorMap": { "ontvangen": "info", "in_behandeling": "primary", "afgehandeld": "success" },
  "labels": { "ontvangen": "Received", "in_behandeling": "Handling", "afgehandeld": "Closed" }
}
```

`colorMap` is keyed on the raw value. `labels` maps a raw value to the text to show, and goes through the translate function. A pill whose field is empty does not render.

A pill does not need a field (schema 2.85.0, screens-relation-pages). `text` is a constant ("Inwoner", "Klant"). `countFrom` counts a related list with one list request and `countLabel` names the count; the pill does not render at 0, while counting or after a failed count:

```json
"typePill": { "text": "Inwoner", "variant": "info" },
"statusPill": {
  "countFrom": { "register": "my-register", "schema": "case", "filter": { "requester": "@objectId", "status": { "ne": "closed" } } },
  "countLabel": { "one": "{count} lopende zaak", "other": "{count} lopende zaken" },
  "variant": "purple"
}
```

The count is read again for another record and after a page refresh.

### Side column

```json
"sideColumn": [
  "case-term",
  { "type": "data", "title": "Handling", "content": { "include": ["assignee", "team", "startDate"], "columns": 1, "editable": false } },
  "case-requester"
]
```

The column sits to the right of the body and holds facts: the deadline, the requester, the handler, the links. A string names a widget declared in the page's `widgets`, which is how a `custom` widget gets there. An object is a widget definition of its own.

The column drops under the body when the page is too narrow for both. That is decided by the room the page has, not by the viewport, so it also holds beside an open sidebar. A `layout` grid keeps working next to it.

### A card that folds

A card in the body grid or the side column whose widget says `collapsible: true` draws a chevron in its header that
folds the card to its header and opens it again; `collapsed: true` draws it folded first. The fold lasts for the visit.
A tab panel (bare widget) has no card to fold and ignores both keys.

```json
{ "id": "tasks", "type": "tasks", "title": "Tasks", "collapsible": true, "collapsed": true }
```

## A widget title that depends on the record

A widget definition may carry `titleWhen: [{ when?, text }]`. The page resolves it against the record and its `@context` rows before the card, the tab strip or a leaf card reads the title: the first entry whose `when` holds becomes the plain `title`, an entry without `when` always holds, and while the record loads or no entry holds the written `title` stays. An empty `text` is a card without a title row. dossiq titles the case Files card "Documents for this request" on a case type that reviews its documents and draws it untitled on the others (DqZaakDocumenten, DqDocumentenBeheer):

```json
{ "id": "case-files", "title": "Files", "titleWhen": [{ "when": { "field": "@context.caseType.documentReview.enabled", "op": "eq", "value": true }, "text": "Documents for this request" }, { "text": "" }] }
```

## Widgets inside another widget's card

`content.leadWidgetIds` names other widgets on the page that a widget's card draws inside itself, after its title row and before its own content, each without a card of its own and only while its own `visibleWhen` holds. dossiq draws the review summary ("4 van 7 beoordeeld") inside the case Files card (DqZaakDocumenten): `"content": { "view": "tab", "leadWidgetIds": ["case-document-verdicts-card"] }`, with the summary left out of the tab's own `widgetIds` so it does not draw twice.

`content.trailWidgetIds` does the same after the card's own content. dossiq ends the Zaakplan card with the case's goals (DqZaak): `"content": { "trailWidgetIds": ["case-goals"] }`.

## A body widget's own cards in the side column

A widget in the body can show cards about what is selected in it in the side column, in place of the generic side cards (DqDocumentenBeheer: `Wie mag dit zien: <file>` and "Controlegetal" while files are ticked). The page provides `cnDetailSideColumn`:

| Member | Meaning |
|---|---|
| `available` | Whether the page draws a side column. Without one the widget keeps its cards where they were. |
| `target` | A selector for the slot at the top of the side column, to `<Teleport>` the cards to. |
| `claim(owner, on)` | Start (`true`) or stop (`false`) showing cards there. While any owner claims, the generic side cards stand aside; they come back when the last one lets go. Release on unmount. |

## A record found by a property of its own

A manifest detail page can name its record by a readable business key instead of its id. Set `config.lookupField` to the record property that holds the key, and use that value in the address:

```json
{ "id": "RegulationDetail", "route": "/compliance/regulations/:id", "type": "detail",
  "config": { "register": "compliance", "schema": "regulation", "lookupField": "slug" } }
```

`/compliance/regulations/AVG` first tries the usual read (id, uuid, `@self.slug`, `@self.uri`). When that finds nothing, it asks for the one record whose `slug` is `AVG`. No match, or two, shows the not-found state. The lookup itself is `resolveDetailRecord` in `src/components/CnPageRenderer/detailLookup.js`.

## The record as a place

These three are what make a record somewhere a handler stays, rather than somewhere they pass through. Each is off by default, so a page that declares none renders exactly as it does today.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `listNavigation` | Object | `null` | Next and previous within the list this record was opened from, as returned by [`useListNavigation`](../utilities/composables/use-list-navigation.md). Shape: `{ available, isFirst, isLast, position, total }`. Omit it and neither control renders, which is what a record reached by a bare link must do. In a manifest app CnPageRenderer passes it (with `previousTo` and `nextTo`) on a detail page that declares `listNavigation: true`, when it was opened from an index page on OpenRegister: the address names the list (`_from`) and its search, sort and filters. |
| `previousTo` | Object \| String | `null` | Router location of the previous record, as `useListNavigation`'s `previousRoute`. When set, the previous control is a real link (middle-click and open in new tab work) and `previous-record` is emitted with `{ event, to }` after the link navigated. `null` keeps it a button that only emits. |
| `nextTo` | Object \| String | `null` | Router location of the next record, as `useListNavigation`'s `nextRoute`. Same behaviour as `previousTo`. |
| `primaryAction` | Object | `null` | The page's primary action, as declared on its manifest page. Renders as the header's primary button and is where the skip link lands. Shape: `{ id?, label, icon?, route?, href? }`. |
| `tabInAddress` | Boolean | `false` | Puts the active tab in the address as `?_tab=<id>`, so a link points at a tab of this record rather than at the record. |
| `tabRoutes` | Boolean | `false` | Puts the active tab in the path: the route's `tab` param names the tab by its `path` (`/projects/12/board`), switching tabs changes the path and Back returns to the previous tab. `?_tab=<id>` links still open their tab. The route must declare `:tab?`. |

Wire the navigation in the host, because the host owns the router:

```js
const nav = reactive(useListNavigation({
  route: useRoute(),
  router: useRouter(),
  currentId: toRef(props, 'objectId'),
  objectType: 'case',
}))
```

```vue
<CnDetailPage
  :listNavigation="nav"
  :previousTo="nav.previousRoute"
  :nextTo="nav.nextRoute"
  :primaryAction="{ id: 'afhandelen', label: 'Zaak afhandelen' }"
  tabInAddress
  @next-record="nav.goNext"
  @previous-record="nav.goPrevious" />
```

With `previousTo` and `nextTo` the two controls are links, so they can be opened in a new tab. The link navigates by itself; `goNext` and `goPrevious` see the `{ event, to }` payload and do not push a second time, so keeping the listeners is safe.

Three refusals are deliberate. A record opened without list context offers no next and no previous, rather than inferring an order nobody chose. The first and the last record say so rather than wrapping. An address naming a tab that does not exist, or one this reader may not see, falls back to the first tab they can see and says so once.

The tabless address is corrected with `replace`, not `push`, so the back button does not walk into the address the reader was just moved off (ADR-052). Later tab changes push, so back and forward walk the tabs they actually visited.

## Opening the page on a widget

A link can name the widget the page should open on, with `?section=<widget id>` in its
query, for example `#/publications/abc?section=pub-tables`. Once the page has rendered,
it scrolls that widget into view: a body-grid widget through its layout entry's
`widgetId`, or a band widget. The id must be lowercase letters, digits and dashes. A
section that is not on the page is ignored. OpenRegister's notification links use this
through the `section` of an `object-detail` action target.

Three behaviours hold every time. A second link to the same record with a different
`?section=` scrolls to that section without reloading the page. Leaving the page while
it is still looking for the widget stops the look and clears its timer. When the
reader's system asks for reduced motion (`prefers-reduced-motion: reduce`), the page
jumps to the section instead of scrolling smoothly.

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `edited` | `object` | The header **Edit** form saved successfully; payload is the saved record. Only fires when `showEditAction` is set. |
| `transitioned` | `{ action, to, object }` | A declarative lifecycle transition (from `lifecycleActions`) succeeded on this page's object. |
| `relation-linked` | `object` | A `relationLinks` action patched a foreign key on this page's object; payload is the updated object. |
| `related-row-click` | `{ collection, row, index }` | A row in a `relatedCollections` section was clicked. |
| `related-object-click` | `object` | An object in the Related widget was clicked. Payload is the raw object; `@self` carries its register, schema and id. On a manifest page [CnPageRenderer](./cn-page-renderer.md) opens the matching detail page. |
| `layout-change` | `Array` | A widget in the body grid was dragged or resized in edit mode. Payload is the updated layout array. The sibling `update:layout` event fires with the same payload so an explicit-layout page can use `:layout.sync`. |
| `layout-resolved` | `object` | The `layoutLeaf` answered a layout for the record. Payload is the whole answer, so the host's task list and upload dialog read `taskList` and `uploadFields` without a second request; the same object is set as `layout` on the injected `objectSidebarState`. |
| `widget-config-change` | `object \| null` | A body-grid widget's config was saved via the cog editor (the widget def), or the widget was removed (`null`). |
| `next-record` | `{ event, to }` \| none | The reader asked for the next record of the list this one was opened from. With `nextTo` set the link has navigated already and the payload is `{ event, to }`; without it there is no payload and the host steps. |
| `previous-record` | `{ event, to }` \| none | The reader asked for the previous record of that same list. Payload as `next-record`, keyed on `previousTo`. |
| `action-next` | `{ next, action, objectId }` | A macro run on this record (an `object-action` whose OpenRegister flow declares `next`) answered `next` or `list`. On `next` the page also steps to the next record of the list, as `next-record` does, when there is one; `list` and a `next` on the last record are left to the host. |
| `primary-action` | `object` | The declared primary action was pressed. Payload is the declaration. |
| `tab-change` | `string` | The active tab changed. Fires whether or not `tabInAddress` is set. |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `#icon` | — | Custom icon (replaces CnIcon) |
| `#header-actions` | — | Action buttons in the header (right side) |
| `#translation-badge` | `{ object }` | Replace the default [`CnTranslatedBadge`](./cn-translated-badge.md) rendered between the title and description when the resolved object's `_translationMeta.translatedFrom` is set. The badge auto-hides on source-of-truth objects, so consumers don't need to gate the slot. Introduced by the `cn-detail-translation-aware-surfacing` change. |
| `#error` | — | Custom error state content |
| `#error-actions` | — | Extra buttons inside the default error state |
| `#not-found` | `{ target }` | Replace the default not-found state. It shows instead of the header and body when the schema-driven fetch answers 404; `target` is the back button's router location. |
| `#empty` | — | Custom empty state content |
| `#empty-actions` | — | Extra buttons inside the default empty state |
| `#stats-header` | — | Custom header above the stats table (replaces default h3) |
| `#stats-rows` | — | Custom table body rows (replaces auto-generated rows) |
| `#default` | — | Main content below the stats table |
| `#sections` | — | Additional content below the default slot |
| `#body` | `{ object, schema, objectId }` | Replaces the whole body (grid, auto Data + Related, create form) with the host's own content; header, actions, sidebar and page states stay. CnPageRenderer puts a page's page-level `widgets[]` with `slot: "body"` here (#1265). |
| `#footer` | — | Footer content (separated by a border) |
| `#widget-{widgetId}` | `{ item, widget }` | Per-widget slot in the body grid (name is `widget-<widgetId>`). Override the default render for one grid cell. `item` is the layout descriptor, `widget` the resolved definition. |

## Body grid (adjustable Data + Related)

The detail body is, at its core, a real drag/resize grid powered by
[`CnDashboardGrid`](./cn-dashboard-grid.md) (GridStack):

- **Default body.** In schema-driven mode (`register` + `schema` + `objectId`),
  once the object loads the body is seeded with two default widgets — a `data`
  widget ([`CnObjectDataWidget`](./cn-object-data-widget.md)) and a `related`
  widget ([`CnRelatedObjectsWidget`](./cn-related-objects-widget.md)). Set
  `showRelatedObjects: false` to seed only the data widget.
- **Edit mode.** When the page is in Buildiq edit mode (injected
  `cnEditingBody`), widgets can be dragged, resized and configured (the per-widget
  cog opens the registered config editor). Geometry changes emit `layout-change`
  / `update:layout`.
- **Explicit grid pages.** Passing `layout` + `widgets` props (a manifest grid
  page) feeds the same engine, so hand-authored grid pages are draggable too. The
  default body is only synthesized when no explicit `layout` is supplied.
- **Widget types** rendered by the grid: `data`, `related`, `integration`, and
  any registered content-driven catalog type (stat / chart / delta / gauge /
  object-list / …). A `#widget-<widgetId>` slot overrides any cell.
- **Field-scoped data widgets (ADR-062).** A `data` widget's `content` accepts
  `include` (field whitelist) / `exclude` (blacklist), forwarded to
  `CnObjectDataWidget` — so one object can be presented as several purposeful
  data widgets ("Core case data" / "Process"), each sized to its field count.
  `collapsedFields` pins how many fields show before "Show all N fields";
  left out, the widget keeps the whole rows that fit its cell.
- **Content-only catalog widgets get card chrome.** `object-list` / `table`
  cells render on `CnWidgetWrapper` with the widget def's `title` (they have no
  chrome of their own); self-chromed catalog widgets (stat / chart / …) render
  bare, as before.
- **Cell-overflow dev warning (ADR-062: the cell is the budget).** In
  non-production builds the page console.warns any grid cell whose rendered
  content is taller than its `gridHeight` — overflow is a design bug (enlarge
  the cell or scope the widget's content), never a scroll surface.
- **Cells below the fold mount when they come near the screen.** A cell whose
  authored top (`gridY` rows of 80px) lies within the first viewport height
  mounts its widget on open, as before. Any other cell stays an empty
  placeholder until an IntersectionObserver reports it within one viewport
  height of the screen, then keeps its widget mounted. Opening a record then
  fetches only for the cards in view. A fixed cell keeps its grid size while it
  waits, and a `sizeToContent` cell holds its `gridHeight` rows. Set
  `eager: true` on the layout entry or the widget definition for a widget that
  must load at once. Edit mode, printing and a browser without
  IntersectionObserver mount every cell at once.

```json
{ "id": "case-terms", "type": "data", "title": "Terms", "eager": true }
```

## Sidebar config object

`CnDetailPage.sidebar` accepts EITHER form:

- **Boolean (legacy, deprecated)** — `:sidebar="true"` activates
  the external `CnObjectSidebar` via the `objectSidebarState`
  inject; `false` deactivates. The first time this form is
  observed per component instance a one-shot `console.warn` fires
  pointing at the migration path.
- **Object (preferred)** — mirrors `CnIndexPage.sidebar` plus
  detail-specific fields:

  ```js
  sidebar: {
    show: true,         // default true; false suppresses the sidebar
    enabled: true,      // default true; false bypasses the external sidebar
    register: 'leads',  // forwarded via objectSidebarState
    schema: 'lead',
    hiddenTabs: ['notes'],
    title: 'Lead detail',
    subtitle: '...',
    tabs: [             // see manifest-abstract-sidebar
      { id: 'overview', label: 'lead.overview', widgets: [{ type: 'data' }] },
    ],
  }
  ```

  Use `show: false` to hide the sidebar declaratively without
  removing the rest of the config (e.g. behind a feature flag or
  a responsive layout watcher).

### Migrating from boolean

Replace:

```vue
<CnDetailPage
  :sidebar="true"
  :sidebar-props="{ register: 'leads', schema: 'lead', tabs: [...] }"
  object-type="lead"
  :object-id="id" />
```

With:

```vue
<CnDetailPage
  :sidebar="{ register: 'leads', schema: 'lead', tabs: [...] }"
  object-type="lead"
  :object-id="id" />
```

`sidebarProps` continues to work for backwards compatibility — when
both `sidebar` (Object) and `sidebarProps` are set with overlapping
fields, the Object form wins and a `console.warn` fires once per
component instance listing the conflicting fields.

## Sidebar tabs from a manifest

Manifest `type:'detail'` pages declare their sidebar tabs in
`config.sidebarTabs[]` (the human-authored source of truth). Each
entry has `id` + `label` (required), optional `icon`, `order`,
`component`, `_note`. Widgets bound to a tab carry
`tabGroup: "<tab.id>"` on `slot:"sidebar"` entries.

```json
{
  "id": "ZaakDetail",
  "route": "/zaken/:id",
  "type": "detail",
  "title": "Case",
  "config": {
    "register": "zaakafhandelapp",
    "schema": "zaak",
    "sidebarTabs": [
      { "id": "overview", "label": "Overview", "order": 10 },
      { "id": "history",  "label": "History",  "order": 20, "icon": "icon-history" }
    ]
  },
  "widgets": [
    { "widgetKey": "data", "slot": "sidebar", "tabGroup": "overview", "gridX": 0, "gridY": 0, "gridWidth": 1, "gridHeight": 1 }
  ]
}
```

The validator checks two invariants:

1. **Tab shape** — each `sidebarTabs[]` entry MUST have non-empty `id` + `label`; `id`s MUST be unique within the page.
2. **Cross-reference** — every `widgets[]` entry with `slot:"sidebar"` and a `tabGroup` value MUST match a declared `sidebarTabs[].id`. Catches the silent-typo case where a tab-bound widget references a non-existent tab.

The CLI `manifest-migrate` transform lifts `config.sidebarTabs[].widgets[]` into top-level `widgets[]` with `slot:"sidebar"` + `tabGroup` at build time. Component-only tab entries (declaring only `component`) are carried forward in the residual `sidebarTabs[]` for runtime resolution against the customComponents registry.

## Usage

### Basic detail page with statistics table

```vue
<template>
  <CnDetailPage
    title="Register Overview"
    description="Statistics for this register"
    icon="DatabaseOutline"
    :loading="loading"
    :stats-title="'Register Statistics'"
    :stats-columns="[
      { key: 'type', label: 'Type' },
      { key: 'total', label: 'Total' },
      { key: 'size', label: 'Size' },
    ]"
    :stats-rows="[
      { type: 'Objects', total: 150, size: '2.4 MB' },
      { type: 'Invalid', total: 3, size: '-', indent: true },
      { type: 'Deleted', total: 7, size: '-', indent: true },
      { type: 'Files', total: 42, size: '1.1 MB' },
      { type: 'Logs', total: 230, size: '512 KB' },
    ]">
    <div class="chart-grid">
      <ChartCard title="Audit Trail"><LineChart :data="auditData" /></ChartCard>
      <ChartCard title="Objects by Schema"><PieChart :data="schemaData" /></ChartCard>
    </div>
    <div class="card-grid">
      <SchemaCard v-for="schema in schemas" :key="schema.id" :schema="schema" />
    </div>
  </CnDetailPage>
</template>
```

### With error handling and retry

```vue
<template>
  <CnDetailPage
    title="Schema Details"
    :error="hasError"
    error-message="Failed to load schema details"
    :on-retry="loadSchema">
    <template #error-actions>
      <NcButton @click="$router.push('/registers')">
        Back to Registers
      </NcButton>
    </template>
    <DetailContent :schema="schema" />
  </CnDetailPage>
</template>
```

### Custom stats rows (manual table body)

When the auto-generated rows from `statsRows` aren't flexible enough, use the `#stats-rows` slot to render your own `<tr>` elements:

```vue
<template>
  <CnDetailPage
    title="Register Stats"
    :stats-columns="[
      { key: 'type', label: 'Type' },
      { key: 'total', label: 'Total' },
      { key: 'size', label: 'Size' },
    ]">
    <template #stats-rows>
      <tr>
        <td>Objects</td>
        <td>{{ stats.objects?.total || 0 }}</td>
        <td>{{ formatBytes(stats.objects?.size || 0) }}</td>
      </tr>
      <tr class="cn-detail-page__stats-row--sub">
        <td class="cn-detail-page__stats-cell--indented">Invalid</td>
        <td>{{ stats.objects?.invalid || 0 }}</td>
        <td>-</td>
      </tr>
    </template>
  </CnDetailPage>
</template>
```

## A record from an app endpoint

A record that is not a register object (a report kept behind an app's own access check, an audit row) is still a `type: "detail"` page: `entitySource: "endpoint"` reads it from the app, and the widgets, header actions and side column work as on an object.

```json
{
  "id": "ReportDetail",
  "route": "/reports/:id",
  "type": "detail",
  "config": {
    "entitySource": "endpoint",
    "sourceConfig": {
      "url": "/apps/myapp/api/reports/{id}",
      "recordPath": "report",
      "attach": { "messages": "messages", "terms": "terms" }
    },
    "titleField": "summary",
    "widgets": [
      { "id": "facts", "type": "facts", "content": { "fields": [{ "label": "Received", "path": "receivedAt", "format": "date" }] } },
      {
        "id": "thread",
        "type": "conversation",
        "content": {
          "field": "messages",
          "textField": "body",
          "timeField": "writtenAt",
          "sideField": "author",
          "usValue": "handler",
          "endpoint": "/apps/myapp/api/reports/@objectId/messages",
          "messageKey": "body",
          "replyOption": { "label": "Visible to the reporter", "key": "visibleToReporter", "value": false }
        }
      }
    ],
    "headerActions": [
      {
        "id": "ask",
        "label": "Ask to reveal the contact",
        "type": "open-form",
        "endpoint": { "url": "/apps/myapp/api/reports/@objectId/reveal-requests", "method": "POST" },
        "formProperties": { "motivation": { "type": "string", "title": "Motivation", "format": "textarea" } }
      }
    ]
  }
}
```

- The endpoint answers `{ report, messages, terms }`: `recordPath` picks the record, and `attach` puts `messages` and `terms` on it, so the `conversation` widget reads `messages` as a field of the record.
- The reply is posted to the widget's `endpoint` with the text under `messageKey` and the switch's state under its `key`; the page then reads the record again.
- The endpoint does the access check. A 403 or 404 shows the not-found state.

## Public (unauthenticated) detail pages

`pages[].config.mode: 'public'` marks a detail route as unauthenticated — token-scoped reader pages like credential verification or shared-link views. Pair with the `@route.<param>` sentinel (see [`resolveRouteSentinels`](../utilities/resolve-route-sentinels.md)) for the token binding:

```json
{
  "id": "CredentialVerify",
  "route": "/credentials/:token/verify",
  "type": "detail",
  "title": "Verify credential",
  "config": {
    "register": "scholiq",
    "schema": "credential",
    "mode": "public",
    "filter": { "token": "@route.token" }
  }
}
```

The schema's typed `mode` enum (`edit | create | public`) gives consumers IDE completion + sharp validator errors on typos. Today the manifest carries the intent — `CnDetailPage` does not yet branch on `mode` for auth-header bypass; the host app skips auth headers based on the route. A follow-up will wire native public-mode handling into the component so consumers don't have to coordinate auth-bypass externally.

## When to use CnDetailPage vs other page components

| Component | Use when... |
|-----------|-------------|
| **CnDetailPage** | Displaying detail info, stats tables, charts, card overviews — no multi-object CRUD |
| **CnIndexPage** | Listing objects with table/cards, pagination, search, mass actions, CRUD dialogs |
| **CnDashboardPage** | Building a widget-based dashboard with drag-and-drop grid layout |

## Collaborative editing defaults

`CnDetailPage` auto-subscribes to live updates for the current object. This wires [`useObjectSubscription`](../utilities/composables/use-object-subscription.md) into the page lifecycle so users see remote changes without polling — including remote pessimistic locks. The store it binds to resolves in two ways:

1. **Explicit `objectStore` prop** (existing behaviour, unchanged) — pass your own store instance; the page subscribes when `objectType`/`objectId` (or `register`+`schema`+`objectId`) are known.
2. **Schema-driven / manifest mode** — when `register` + `schema` are set and no `objectStore` prop is passed (the `CnPageRenderer` path), the page falls back to the library's default `useObjectStore()` — the same store its self-fetch uses — so **manifest-driven detail pages get live updates with zero app-side wiring**. Legacy `objectType`-only mounts without an explicit store keep today's behaviour (no subscription).

Live events are hints: the underlying `liveUpdatesPlugin` refetches the object (burst-coalesced, in-flight-deduped), the store cache updates, and the page re-renders reactively. When notify_push is unavailable the transport falls back to visibility-gated polling.

When the cached `@self.locked` block indicates another user holds the lock, `CnDetailPage` mounts [`CnLockedBanner`](./cn-locked-banner.md) above the content. The banner renders only when `lockedByMe === false`.

Opt-out props:

| Prop | Default | Behaviour |
|------|---------|-----------|
| `subscribe` | `true` | When `false`, skips the auto-subscribe (useful for read-only / archive views). From a manifest: `pages[].config.subscribe: false`. |
| `objectStore` | `null` | Pinia store instance. When set it always wins over the schema-driven fallback. When omitted **and** the page is not in schema-driven mode, both subscribe and lock-state are skipped. |

See [`useObjectLock`](../utilities/composables/use-object-lock.md) for the lock state contract; the lib does not yet auto-acquire on edit-mode toggle (planned for a follow-up cycle that wires the form dialogs).

## Integration props (AD-19)

| Prop | Type | Default | Notes |
|---|---|---|---|
| `surface` | String | `'detail-page'` | Rendering surface forwarded to integration widgets in the grid layout (widget defs with `type === 'integration'`). Drives the AD-19 surface fallback. |
| `integrationContext` (`integration-context`) | Object \| null | `null` | Object context `{ register, schema, objectId }` forwarded to integration widgets. When omitted it is derived from `sidebarProps.register` / `sidebarProps.schema` (or `objectType`) and `objectId`. |

### A widget from a leaf built on another Vue major

An `integration` widget whose provider is registered with `renderMode: 'mount'` renders through a [CnLeafMountHost](./cn-leaf-mount-host.md) instead of the provider's SFC. The page calls `mount(el, props)` with `{ register, schema, objectId, surface, integrationContext }` when the widget is in the layout, `unmount(el)` when it leaves or the page is torn down, and unmounts and mounts again when the record changes. A throwing `mount` shows an inline error in that widget only; the rest of the page renders. See the [integration registry guide](../integrations/registry.md#two-render-modes).

## Built-in Actions menu

The header carries the shared [`CnActionsMenu`](./cn-actions-menu.md) overflow `…` — **Refresh**, **Documentation**, and **Request a feature** — after any `#actions` slot content. Request-a-feature is **on by default**; **Refresh is shown only when it will do something** — `showRefresh` is tri-state (`true`/`false` force it; the default `null` is **auto**: shown when a consumer attached an `@refresh` listener *or* the page is in schema-driven mode and can self-fetch). A legacy `objectType`-mode page that never wires `@refresh` therefore shows no dead Refresh button. Force it with `:show-refresh="true"`/`false`; opt out of Request-a-feature with `:show-request-feature="false"`.

- **Refresh** emits `@refresh` and, unless the host calls `event.preventDefault()`, fires the `cn:page:refresh` event-bus channel with `{ widgetId, title }`.
- **Documentation** renders only when `documentationUrl` is set, opening it in a new tab.
- **Request a feature** opens the report dialog, then the forge's feature-request issue form with the `detail:<id>` surface as its English headline, when mounted under `CnAppRoot`.

Set `:page-id` for a stable id/surface (it otherwise falls back to a slugified `title`). All the menu props are forwarded to [`CnActionsMenu`](./cn-actions-menu.md):

| Prop | Default | Description |
|------|---------|-------------|
| `documentationUrl` | `''` | When set, renders the **Documentation** entry (opens in a new tab). |
| `documentationLabel` | `t('Documentation')` | Pre-translated Documentation label. |
| `specRef` | `''` | Forwarded to the feature-request modal. |
| `refreshing` | `false` | While true, the Refresh item is disabled and shows a loading spinner for as long as this stays true (reflects the real refresh time). |
| `refreshLabel` | `t('Refresh')` | Pre-translated Refresh label. |
| `requestFeatureLabel` | `t('Request a feature')` | Pre-translated Request-a-feature label. |
| `actionsMenuLabel` | `t('Actions')` | Pre-translated overflow-menu trigger label. |

| Slot | Description |
|------|-------------|
| `action-items` | Extra items appended inside the overflow menu, after the built-in trio. |

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnDetailPage.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnDetailPage/CnDetailPage.vue) and update automatically whenever the component changes.

<GeneratedRef />

### Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showRelatedObjects` | Boolean | `true` | Whether to render the Related section beneath the data widget. Set `false` on pages that surface relations elsewhere (e.g. the sidebar) to drop the section. |
| `createRoute` | String \| Object | `''` | Route pushed when the page's "create" action fires (empty disables it). |
| `showEditAction` | Boolean | `false` | Show an **Edit** button in the header that opens the record's schema form (`CnFormDialog`) scoped to this record, saving through the object store and emitting `@edited`. Needs `register` + `schema` + `objectId`; hidden without them. `CnPageRenderer` sets it for every schema-bound `type:"detail"` page — the same set of records whose index tables stop offering an edit modal. Declare `config.showEditAction: false` to keep a detail page read-only. |
| `formSize` (`form-size`) | String | `'normal'` | NcDialog size for this page's create and edit form dialogs (`'small'`, `'normal'`, `'large'`). Set from the manifest as `config.formSize`. Before 2.44.0 the page passed no size, so both forms sat at `normal` however many properties the schema declared, while a manifest `open-form` header action could already ask for `large`. |
| `formColumns` (`form-columns`) | Number | `1` | How many columns the create and edit forms flow their fields into (`1` or `2`). Pair `2` with `formSize: 'large'`, or the two columns are merely two narrow ones. Textareas and JSON editors still span both, and the layout collapses back to one column below 700px. Set from the manifest as `config.formColumns`. |
| `editLabel` | String | `''` | Label for the header Edit button. Defaults to a translated "Edit". |
| `editTitle` | String | `''` | Title of the record edit form, run through the host translate. Empty uses the Edit button's label. |
| `editSubtitle` | String | `''` | One line under the edit form's title, run through the host translate. Empty shows none. |
| `editFootnote` | String | `''` | A note under the edit form's fields (manifest `config.editFootnote`), run through the host translate and passed to the form as its `footnote`. Empty shows none. |

### Widget icons (ADR-062)

Every `config.widgets[]` def may carry `icon` (an MDI component name, e.g.
`"CheckboxMarkedOutline"`). Data widgets forward it to their card header via
`CnIcon`; content-only catalog widgets (object-list / table) render it in
their `CnWidgetWrapper` title. Together with the shared
`var(--border-radius-large, 8px)` card radius this keeps all detail-page
widgets in one visual family.

## Header actions menu

The page header's overflow menu carries Refresh plus the mandatory trio Request a feature / Report a bug / Documentation. `showReportBug` and `showDocumentation` (both `true` by default) exist for a surface that must suppress one deliberately; the shared menu resolves each target itself, so leaving them on costs nothing. The Documentation entry deep-links to this page's own section using the page id as its anchor.

## A ribbon of verb buttons beside the status pill

A header action of `type: "api-call"` with `ribbon: true` is drawn as a button in one row beside the record's status pill, and is not listed in the Actions menu. It keeps what every `api-call` has: `confirm`, a `reason` field, a `preview` before Commit, and a toast and a page refresh after the call.

```jsonc
"statusPill": { "field": "status" },
"headerActions": [
  { "id": "approve", "label": "Approve", "type": "api-call", "ribbon": true, "confirm": true,
    "url": "/apps/x/api/items/@objectId/approve", "visibleWhen": { "field": "status", "value": "pending" } },
  { "id": "reject", "label": "Reject", "type": "api-call", "ribbon": true, "confirm": true,
    "reason": { "label": "Reason", "required": true, "field": "comment" },
    "url": "/apps/x/api/items/@objectId/reject", "visibleWhen": { "field": "status", "value": "pending" } }
]
```

## Type eyebrow and breadcrumb

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showTypeEyebrow` | `Boolean` | `true` | `false` (manifest `config.showTypeEyebrow: false`) drops the type label above the record name once the record resolves, for a header that says the type in a pill instead. |
| `breadcrumb` | `Object \| null` | `null` | A breadcrumb line above the header (manifest `config.breadcrumb`): `{ label, route?, params?, href? }` names the list the record belongs to; the record's display name follows as the current crumb. The label goes through the host translate function. |

```json
"config": { "showTypeEyebrow": false, "breadcrumb": { "label": "All cases", "route": "Cases" } }
```

A breadcrumb's label shows as text. `breadcrumb.icon` (an MDI name such as `Home`) draws that icon as the first crumb instead, with the label as its accessible name.

## Views behind a switch (`views`)

A detail page can offer a few views of a record, each its own widget grid, behind a segmented control in the page header. The chosen view renders in a region below the body grid. The props are the same as on [CnDashboardPage](./cn-dashboard-page.md#views-behind-a-switch-views): `views`, `defaultView` and `viewsLabel`.

- Each view is `{ id, label, icon?, emptyText?, widgets, layout }`. `widgets` and `layout` have the same shape as the page's own and render with the same grid.
- The page's own `widgets` and `layout` stay above the region. Choosing a view swaps only the region.
- The chosen view is in the address (`?view=<id>`, so a link opens it) and in the user's preferences (the app's preferences endpoint, mirrored in the browser). The address wins, then the stored choice, then `defaultView`, then the first view.
- The switch is a radio group named by `viewsLabel` (default "View"). Every option carries `aria-controls` pointing at the region, a `region` landmark named after the chosen view. Arrow keys, Home and End move the choice and focus stays on the switch.
- A view with nothing to draw shows its `emptyText`, else "This view has no widgets yet.", never a blank area.
- On a detail page, views replace the automatic Data and Related body. Put a `data` widget in a view, or in the page's own `layout`, to keep it.
- The stored choice is kept per page (its `pageId`, else its route name), not per record.

```json
{
  "id": "CaseDetail", "type": "detail", "route": "/cases/:id",
  "config": {
    "register": "dossiq", "schema": "case",
    "viewsLabel": "Case view",
    "views": [
      { "id": "overview", "label": "Overview",
        "widgets": [{ "id": "case-data", "type": "data", "title": "Details" }],
        "layout": [{ "id": "o1", "widgetId": "case-data", "gridX": 0, "gridY": 0, "gridWidth": 12, "gridHeight": 6 }] },
      { "id": "documents", "label": "Documents",
        "widgets": [{ "id": "case-files", "type": "files", "title": "Documents" }],
        "layout": [{ "id": "d1", "widgetId": "case-files", "gridX": 0, "gridY": 0, "gridWidth": 12, "gridHeight": 6 }] }
    ]
  }
}
```

### Each view arranged per user (`userLayout`)

> **Deprecated: layout belongs to Buildiq.** Arranging a page is Buildiq's job (Ruben, 18 Oct 2026): its **Indeling aanpassen** edits the layout everybody sees. `userLayout` still works for this release and will be removed after it. While Buildiq edits the page (`cnEditingBody`), the grid shows the manifest layout, and a drag or resize goes into the manifest Buildiq saves, also on a page with `userLayout`. A user arrangement made outside an in-page edit session is saved at once, because no **Done** follows to save it.


With `config.userLayout: true` the header shows **Arrange view** next to the view switch. While it is on, the chosen view's grid is draggable. **Done** stores the arrangement for that view and user (a user preference under `dashboard-layout.<page>.view.<view>`, on the server and mirrored in the browser), and the next visit opens with it. **Reset view** returns the chosen view to its manifest layout and emits `view-layout-reset` with `{ view }`; other views keep theirs. The manifest `layout` is never changed by a user, and the page's own body grid is not affected.

```json
"config": { "register": "dossiq", "schema": "case", "userLayout": true, "views": [ ... ] }
```

## Header card and header widget

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `headerCard` | `Boolean` | `false` | Draws the header (pills, title, actions) as a bordered card on the surface colour (manifest `config.headerCard`), as the board's case header. Theme hooks: `--cn-detail-header-card-padding` (22px 24px), `--cn-detail-header-card-radius` (12px), `--cn-detail-header-row-gap` (22px). |
| `headerWidget` | `String` | `''` | The id of a widget in `widgets` to render inside the header, on its own row under the title and the actions, without a card of its own (manifest `config.headerWidget`). The widget leaves the body grid and its row closes up. An id that names no widget renders nothing extra. |

```json
"config": {
  "headerCard": true,
  "headerWidget": "case-stages",
  "breadcrumb": { "label": "All cases", "route": "Cases" }
}
```

Blocks such as favourites, follow and attention are placed with the layout you already have: a `layout` entry's `gridY` puts one under the tabs, and `sideColumn` takes its widget id.

## Widgets per record: visibleWhen and visibilityContext

A widget in `widgets` that carries `visibleWhen` is drawn only while the condition holds for the loaded record. It is the same grammar as everywhere else (`field`, `op`, `value`, `all`, `any`, `endpoint`, `source`). A widget without `visibleWhen` renders as before. While the record loads, a conditional widget stays out of the grid, so it never shows and then vanishes. In edit mode every widget stays visible.

`visibilityContext` (manifest `config.visibilityContext`) names records the page reads beside the loaded one. Each entry is `{ field, register, schema }`, where `field` is the property holding the other record's id. A condition reads that record as `@context.<name>.<path>`, in the grid and in a tabs widget's tab conditions. A record that cannot be read is absent, so its condition fails safe.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `visibilityContext` | `Object` | `{}` | `{ <name>: { field, register, schema } }`: the records conditions read as `@context.<name>`. |

```json
"config": {
  "visibilityContext": { "caseType": { "field": "caseType", "register": "dossiq", "schema": "caseType" } },
  "widgets": [
    { "id": "family-plan", "type": "family-plan", "title": "Family plan",
      "visibleWhen": { "field": "@context.caseType.category", "op": "in", "value": ["Sociaal domein"] } }
  ]
}
```

## Side cards per record: sideColumnFrom

`sideColumnFrom` (manifest `config.sideColumnFrom`) lets the record decide which side cards it shows and in what order. It is a field path read like a `visibleWhen` field, so it can read a `visibilityContext` record: a case page reads the list its case type keeps. When the value is a non-empty list of ids, the side column is those `sideColumn` entries in that order; an id that names no entry is skipped, and each card still follows its own `visibleWhen`. Any other value, or none, keeps `sideColumn` as declared, so a case type that lists nothing shows the usual column.

```json
"config": {
  "visibilityContext": { "caseType": { "field": "caseType", "register": "dossiq", "schema": "caseType" } },
  "sideColumn": ["deadline", "requester", "handling", "consent", "people"],
  "sideColumnFrom": "@context.caseType.sideCards"
}
```

A case type with `"sideCards": ["consent", "people", "deadline"]` shows those three cards, in that order; one without `sideCards` shows all five.

## Breadcrumb current field and separator, widget actions (zuiddrecht-pixel-gaps-3)

- `config.breadcrumb.currentField` (a dotted field path, e.g. `identifier`) makes the current crumb that field's value instead of the display name; an empty value falls back to the display name. `config.breadcrumb.separator` draws that text (e.g. `/`) between the crumbs instead of the chevron.
- `config.breadcrumb` may be a list of crumbs for a record that sits more than one level deep: `[{ "label": "Settings", "href": "..." }, { "label": "Case types", "route": "CaseTypes" }]` reads "Settings / Case types / Omgevingsvergunning regulier". `currentField` and `separator` may sit on any crumb of the list.
- A crumb with `parent` instead of `label` is the record's parent, for a sub-record (a sub-case under its case). `parent` names a `config.visibilityContext` entry, which says which field holds the parent's id and where the parent lives; the page reads the parent once. The crumb shows the parent's `labelField` value (e.g. `identifier`), else its name or title, else the crumb's own `label`, and links to `route` with the parent's id as the `param` route parameter (default `id`), or to `href` with `{id}` filled in. A record without a parent drops the crumb; a trail left with no crumb before the record draws nothing.

```json
{
  "visibilityContext": { "parentRecord": { "field": "parent", "register": "app", "schema": "case" } },
  "breadcrumb": [
    { "label": "Cases", "route": "Cases" },
    { "parent": "parentRecord", "labelField": "identifier", "route": "CaseDetail" }
  ]
}
```

A sub-case of `Z-2026-001` reads "Cases / Z-2026-001 / Z-2026-001-1"; a case without a parent reads "Cases / Z-2026-002".
- `config.headerMetaWhen` (`[{ when, text }]`) makes the meta line depend on the record: the first entry whose local `visibleWhen` condition holds replaces `headerMeta`, and none leaves it. PqOfferte reads "not sent yet · prices excl. VAT" on a draft (`{ "when": { "field": "status", "value": "draft" }, "text": "not sent yet · prices excl. VAT" }`).
- `config.headerMetaCounts` (`{ <name>: { register, schema, filter? } | { entitySource } }`) lets `headerMeta` count a list as `{count:<name>}`, as on a list page: `"een van {count:organisations} organisaties op deze omgeving"` (DqTenant). While a count is missing the line is left out.
- `config.headerMetaLastChange: true` reads the record's newest create or update entry from its audit trail and offers it to `headerMeta` as `{_lastChange.userName}`, `{_lastChange.user|user}` and `{_lastChange.created|date}`: "last changed \{_lastChange.created|date\} by \{_lastChange.userName\}" (DqZaaktype). A trail that cannot be read leaves the tokens empty.
- `config.recordLastChange: true` reads that same entry for the widgets on the page (provided as `cnRecordLastChange`; `headerMetaLastChange` provides it too). A facts card reads it as `_lastChange.userName` and `_lastChange.created`: "Last changed on \{date\} by \{user\}" (DqContact, DqOrganisatie "Historie").
- `showWidgetActions` (manifest `config.showWidgetActions`, default `true`): `false` drops the overflow Actions menu from the cards of the body grid and the side column, unless a widget definition sets `showActions: true`. A definition with `showActions: false` drops its menu either way. A catalog card that offers an Add action keeps the menu that holds it.
- With `headerWidget` a long title now wraps beside the header actions instead of pushing them onto the next row.

## Favourite and follow beside the title

When the loaded object carries `@self.favourite` or `@self.watching` (OpenRegister's interaction markers), the header shows a star ([`CnFavouriteToggle`](./cn-favourite-toggle.md)) and a Follow toggle ([`CnFollowToggle`](./cn-follow-toggle.md)) beside the title. Nothing renders without the markers.

| Prop (manifest `config.*`) | Type | Default | Description |
|------|------|---------|-------------|
| `favourite` | Boolean | `null` | Automatic when unset. `false` removes the star. |
| `follow` | Boolean | `null` | Automatic when unset. `false` removes the Follow toggle, and the object read then no longer asks for `@self.can`. |
| `followRow` | Object \| null | `null` | The board look's follow row (manifest `config.followRow`): `presence: true` says who else has the record open now, with their initials, before the Follow control ("Anouk Bakker is also looking at this record now", or "… and 2 others …"); `count: false` draws no follower count. |
| `followNotifies` | Boolean | `true` | `false` when the register sends no change notifications to followers; the Follow tooltip then says so. |
| `extend` | Array | `[]` | Extra `_extend[]` values for the object read. `@self.can` is added while the Follow toggle can render, because OpenRegister returns the rights (and so `manage`) only on request. |
| `permissions` | Boolean | `false` | Read the record's rights (manifest `config.permissions: true`): the object read asks for `@self.can`, also with `follow: false`. While `can.update` is `false` the Edit button, the header actions with `role` `edit` or `update` and the inline editors of the data and map widgets are off. A record without `can` keeps every control. Widgets read the rights as `cnRecordCan` and `cnRecordEdit.denied`, the `actions` slot as `can`, and a `visibleWhen` as `@self.can.<name>`. |
| `readOnlyWhen` | Object | `null` | A condition on the record in the `visibleWhen` grammar (manifest `config.readOnlyWhen`). While it holds, the page treats the record as one this reader may not update, as with `can.update` `false`: no Edit button, no header actions with `role` `edit` or `update`, no inline editors. `{ "field": "mergedInto", "op": "notEmpty" }` keeps a record that was merged into another from being edited. The condition is decided on the page (no `endpoint` or `source`) and may read the `visibilityContext` records as `@context.<name>.<path>`. While the record is loading the controls stay as they are. |

## Read state: opening a record marks it read

When the loaded object carries `@self.unread: true` (OpenRegister `object-read-state`), the page sends `PUT /apps/openregister/api/objects/{register}/{schema}/{id}/read-state` once per page load, after the object has rendered. Nothing is sent when the object failed to load, does not carry the marker, or `markRead` is `false`.

When the object carries `@self.unread` (true or false), the Actions menu offers **Mark as unread**, which sends `DELETE .../read-state` and emits `marked-unread`. The page stays open, unless `markUnreadNavigatesBack` is set.

| Prop (manifest `config.*`) | Type | Default | Description |
|------|------|---------|-------------|
| `markRead` | Boolean | `true` | `false` keeps the page from marking anything read. |
| `markUnreadNavigatesBack` | Boolean | `false` | After Mark as unread, go back one step in the router history. |

| Event | Payload | Description |
|-------|---------|-------------|
| `marked-unread` | — | After the record was marked unread. |

Tabs of a `tabs` widget show what is new on them: see [`CnTabsWidget`](./cn-tabs-widget.md#what-is-new-on-a-tab).

## The board look (screens-detail-page-parity)

With `look: "board"` (the manifest root key, `config.look`, or the `look` prop) the detail page takes the shape of the screens, `dossiq/DqZaak`. Without it nothing changes.

- **Header.** Two rows on the page ground: row 1 is the title as an h1 (28px) with the header buttons at its end; row 2 holds the type and status pills, the breadcrumb, a middle dot and the meta line, then the `headerFields` chips. The breadcrumb does not render above the header. The last breadcrumb is the record's kenmerk (`breadcrumb.currentField`, for example the case number) and the title when the record has none; the h1 is always the title. The header is never a card, and draws no icon or type eyebrow.
- **Buttons.** Quick actions, Edit (its own labelled button, also with `inlineActions`; `editInMenu` moves it into the menu), the buildiq square, then the menu labelled "More" (`actionsMenu.label` renames it), as a secondary button. No primary button when the next-step card shows. A quick action whose action declares `variant: "primary"` is a primary button and `variant: "outline"` keeps its primary-coloured outline (kvk/DqCompany); the other quick actions, Edit and More are the board's neutral 40px buttons (the main background, a grey border, the main text at 600, a 16px icon), also under a theme that outlines every secondary button in the primary colour.
- **Tabs.** A `tabs` widget draws folder tabs: no coloured top edge, grey borderless count badges, no icons, no "More" overflow. The strip's tab list is named by `tabsLabel`, by default "&lt;page title&gt; parts". An activity tab (an `audit-trail` or `timeline` widget, or the `activity` integration) is named History and rendered last, and the activity is not also a body section.
- **Cards.** Body cards take radius 12, padding 20px 22px and a 17px heading; data cards list fields in 200px columns. Side cards take a 15px muted heading and no Actions menu (`showWidgetActions` is `false` unless the manifest sets it). A `banner` widget in `sideColumn` moves to the top, the activity widget to the end, and the History card ends with the line "Identifier: &lt;value&gt;" read from `identifierField`.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `look` | String | `''` | `nextcloud` or `board`. Empty takes the look the app provides. |
| `headerMeta` | String | `''` | The meta line on row 2 (manifest `config.headerMeta`): a field template such as `via {channel}`. An enum field reads as its `x-enum-labels` label. A token can format its value as a record-list row does: `date` ("7 okt"), `datetime`, `weekday` ("ma 5 okt", `weekday:today`), `longdate` ("7 oktober", `longdate:year`), `time`, `user` (a user id's display name), `group` (a group id's display name), `currency:EUR` (or `currency:<field>`), `relative`, `relativetime`, `days`. An empty token drops itself and the separator before it (`{amount\|currency:EUR} · {cashier\|user} · {at\|longdate} {at\|time}` without a cashier reads "€ 96,41 · 7 oktober 11.43"); a line with no value at all is dropped. |
| `tabsLabel` | String | `''` | The accessible name of the tab list (manifest `config.tabsLabel`). |
| `identifierField` | String | `''` | The record field named in the last line of the History side card (manifest `config.identifierField`). |
| `titleField` | String | `''` | The record field the header names the record by (manifest `config.titleField`, a dotted path such as `number`). An empty value falls back to the display name. Works in both looks. |

The rules live in `src/css/look-board-detail.css`, scoped under `.cn-look-board`.

## A side card that follows a selected row (`follows`)

A side card can describe the row another list on the page has selected instead of the page's own record. Board DqZaaktypeVelden draws "Keuzelijst: Soort bouwwerk" beside the Velden table: the options of the selected field, with "Optie toevoegen". Those options are stored on the field's own record.

```json
{
  "sideColumn": [
    {
      "id": "side-choice-list",
      "type": "field-list",
      "title": "Choice list: {name}",
      "tabs": ["fields"],
      "follows": {
        "widget": "case-type-fields-editor",
        "register": "dossiq",
        "schema": "propertyDefinition",
        "when": { "field": "enumValues", "op": "notEmpty" }
      },
      "content": {
        "field": "enumValues",
        "add": { "label": "Add option", "scalar": true, "unique": true, "fields": [{ "key": "value", "label": "Option", "required": true }] }
      }
    }
  ]
}
```

- The followed list is an `object-list` with `content.rowSelection: true`. It publishes the rows it shows and the row the reader clicks, and marks that row.
- The card is hosted on that row (CnFollowingWidgetHost). Its record, id, register and schema are the row's, so a `field-list` saves to the row.
- The card shows the selected row when `when` holds for it. While nothing is selected, it shows the first row for which `when` holds. Without such a row it draws nothing.
- `{field}` in the title is filled from the row, after the title is translated.

CnDetailPage provides the selection store (`cnWidgetSelection`, from `utils/widgetSelection.js`). CnDetailWidgetHost provides the id of the widget it hosts, which is the key a list publishes under.
