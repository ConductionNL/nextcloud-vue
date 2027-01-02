---
sidebar_position: 2
---

import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnIndexPage.md'

# CnIndexPage

The main list page component. Combines a data table (or card grid), filter bar, pagination, mass actions, CRUD dialogs, and a right-click context menu into a single schema-driven page.

**Wraps**: NcEmptyContent, NcLoadingIcon (from @nextcloud/vue), CnContextMenu

## Try it

<Playground component="CnIndexPage" />

![CnIndexPage showing the full list page with filter bar, data table, and right sidebar](/img/screenshots/cn-index-page.png)

![CnIndexPage showing the full list page with filter bar, data table with rows, and right sidebar](/img/screenshots/cn-index-page.png)

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | *(required)* | Page title |
| `description` | String | `''` | Optional subtitle |
| `pageTabs` | Array | `null` | Tabs to sibling pages above the toolbar (manifest `config.pageTabs`), each `{ id?, label, route?, params?, query?, href?, countFrom?, adminOnly?, permission? }`; `countFrom: { register, schema, filter? }` adds that list's count. `adminOnly: true` draws the tab for an instance admin only, and `permission` for a user who holds that permission (with no permissions known, the tab shows, as a menu entry does). **This only hides the tab. It is not access control:** the page the tab points to must still refuse a user who may not see it, on the server, because anyone can type its address. The current route's tab is marked, and a click follows the tab on the app's router. Wins over a named source's page tabs (DqPrivacy, DqContracten). |
| `notice` | Object | `null` | A note card under the list (manifest `config.notice`): `{ text, variant?, placement? }` with variant `info` (default), `success` or `warning`; the text goes through the host translate. `placement: 'page'` draws it under the list card, on the page ground (DqContracten). `visibleWhen` (reader groups, an endpoint, an installed app) shows the note only for readers it holds for, for example a read-only hint for non-administrators; it stays hidden until the answer is in and when the request fails. |
| `defaultFilters` | Object | `null` | Filters the list opens with (manifest `config.defaultFilters`), `{ field: value \| [values] }`: applied when the address names no filter and no saved view, shown on the Active line and removed with their chip or Clear all like any other filter. An address that names a filter wins (DqContracten). |
| `heldDefaultFilters` | Array | `null` | The `defaultFilters` keys that stay while the address names filters of its own (manifest `config.heldDefaultFilters`). A link to one case type keeps `isFinalStatus: false`; a link that names the key itself, or a saved view, decides on its own (DqWerkbord). |
| `breadcrumb` | Object \| Array | `null` | A breadcrumb under the title (manifest `config.breadcrumb`): one crumb `{ label, route?, params?, href?, icon?, separator? }` or a list; the title follows as the current crumb. Drawn as the detail header's breadcrumb row. |
| `headerMeta` | String | `''` | A note after the breadcrumb and a middle dot (manifest `config.headerMeta`); `{total}` and `{shown}` are the list's counts, e.g. `"{total} lopend"`, and `{count:<name>}` the total of a list named in `headerMetaCounts`. `{rows:<field>}` counts the list's rows whose field is set (every row of a sort source's list, else the rows on screen), and a part in square brackets is left out while a count in it is zero: `"{total} zaken op uw naam[, waarvan {rows:coveredFor} als waarnemer]"` (DqAanMijToegewezen). In the board look a note that carries a count replaces the "\{shown\} of \{total\}" line under the title. |
| `headerMetaCounts` | Object | `null` | The other lists `headerMeta` counts, by name: `{ suppliers: { register, schema, filter? } }`, for `"{total} contracten bij {count:suppliers} leveranciers"`. While a count loads, or when it fails, the note is left out. |
| `headerMetaSource` | Object \| null | `null` | An endpoint (`{ url, method?, params?, responsePath? }`, the grammar of a widget's `endpointSource`) whose answer fills `{source}` in `headerMeta`, for a line no list count gives. While it reads, after a failed read or for an empty value the note is left out. |
| `showTitle` | Boolean | `false` | Show the page header (icon, title, description) inline above the table. When `false` (default), the title is shown in the sidebar header instead. |
| `icon` | String | `''` | MDI icon name for the page header. Defaults to `schema.icon` when a schema is provided. |
| `cardAccent` | Function | `null` | `(object) => { variant, icon?, label? } \| null`: a status accent per card in the card view, a colored start border and icon (see CnObjectCard `accent`). |
| `schema` | Object \| String | `null` | OpenRegister schema for auto-generating columns, filters, and form fields. In [self-fetch mode](#self-fetch-mode) a String is the schema **slug** — the resolved schema object then drives column generation. |
| `objects` | Array | `[]` | Row data. **Omitting this prop** while `register` + `schema` are set switches the page into [self-fetch mode](#self-fetch-mode) — it drives the list off the object store itself. |
| `entitySource` | String | `''` | Name a registered NON-OBJECT collection to list (e.g. `flows`), instead of `register` + `schema`. The third data mode: a flow definition is deliberately not an OpenRegister object, so an index had nothing to bind to and such lists became bespoke `type: "custom"` pages. Takes precedence over `register`/`schema` and suppresses self-fetch; non-empty `objects` still wins over both. Sources are registered in `indexSources.js`; `tasks` lists the viewer's task inbox from OpenRegister's flow-tasks read, with its own columns, scope tabs, deep-link rows, no Add button and a pager: 20 rows a page (`sourceConfig.limit` sets another), fetched with `limit` and `offset`, and a new tab, filter or page size returns to page 1. A registered source pages the same way when it sets `pages: true` and supplies `total()`. A registered source that declares `queryParams` (a list of keys) is narrowed by those keys of the page's address, merged over the active tab on every load, and a new address query reloads: the task inbox reads `scope`, `flow`, `node`, `overdue`, `isTerminal`, `state`, `priority`, `kind` and `objectUuid`, so a link such as OpenRegister's flow progress report (`/flow-tasks?scope=all&flow=…&node=…&overdue=true`) opens on exactly those tasks. `flows` lists the app's flows with each flow's last run and its runs this week (one `GET /api/flow-runs/summary` request), a status switch that pauses or starts a flow in place, the quick filters All, Active, Paused and With errors (`sourceConfig.state`, counted from the loaded list) and a footer note. The health dot stands before the name and the owner before the status (board OrFlows); `sourceConfig.extraColumns` narrows those two, `[]` leaving both out. `flowRuns` lists this week's runs of the app's flows; a row opens the run on its flow's canvas (`/flows/:flowId?run=:uuid`). Each row shows the flow, status, started, duration, how the run started (on a schedule, run by hand, webhook, sub-flow or object event) and the user it ran as; a failed or stopped run shows its error under the flow name. The quick filters All and Failed (failed, dead-letter and stopped runs) narrow the list, with counts, and `sourceConfig.state: 'failed'` opens it on Failed. `sourceConfig.counters: true` draws the run counters above the list (runs, finished, failed, waiting, subjects with their roles; board OrFlowRuns) and adds a Subject column, and `sourceConfig.flowId` narrows the list to one flow (board OrFlowOverzicht). Any source can supply `counters()`, returning `{ id, label, count, note, variant }` tiles. Both draw the page tabs Flows and Runs this week, leading to `/flows` and `/flow-runs` (override with `sourceConfig.flowsRoute` / `sourceConfig.runsRoute`). A source can supply `pageTabs()`, `tabCounts()` and `footerNote`; a manifest `quickFilters` or `footerNote` still wins. `endpoint` lists rows from an app's own endpoint: set `sourceConfig` explicitly to `{ url: '/apps/<app>/api/<path>', rowsPath?: 'results', ...params }`; the url is resolved with `generateUrl` and fetched with the reader's session (the endpoint authorizes), the rows are read at `rowsPath` (or the body when it is an array), and the other keys plus the active quick filter's filter go along as query parameters. Declare the `columns` in the manifest. With `sourceConfig.pages: true` the endpoint pages: the page draws its pager and sends `limit` and `offset` (20 a page, `sourceConfig.limit` sets another), reading the total at `totalPath`; `pages` itself is never sent. A quick filter with `showCount` is counted by the same request with that tab's filter: its total at `sourceConfig.totalPath` (`total` by default), else the rows in the answer. Without an explicit `sourceConfig.url` (including CnPageRenderer's fallback that hands over the page config) nothing is requested, the list stays empty and one console error names the page: page-config keys never become query parameters. Three more keys: `searchParam` sends the page's search term to the endpoint as that parameter (`sender`), a new term reloading from page 1; `notePath` with `noteText` reads a value off the answer and shows it above the rows in that sentence, its one placeholder taking the value (`{ notePath: 'filterOrder', noteText: 'Filters run in this order: {order}' }`, a list joined by commas); and a load the endpoint refuses with 403 shows the endpoint's `message`, else `refusedText`, else "You may not read this list.", in place of the rows, the search and the tabs. Any other failed load shows the error state rather than an empty list. `summary` shows other parts of the same answer above the rows, in declared order: a list of `{ label, path }` (`[{ label: 'Verdict', path: 'verdict' }, { label: 'In the EU', path: 'counts.eu' }]`), each label through the app's translate and each value read at its dot-path; a boolean reads Yes or No, and an entry whose path holds nothing, an object or a list is left out. It is read off the answer the rows came from, so it costs no second request, and it is not shown when the load was refused. `flagSwitch` (`{ label, path, url, refusedText? }`) draws a switch above the rows bound to the boolean at `path` in the same answer; flipping it sends `PUT url` with `{ enabled }`. When the endpoint refuses with 409 the switch keeps its old value and the page shows the endpoint's `message` (else `refusedText`, else "This setting could not be changed."), followed by the entries of the answer's `blocking` list by `name`, `label`, `title` or `id`. The switch shows only once the answer holds a boolean at `path`. `queryParams` names keys of the page's address the endpoint reads (`['fileId']`): each one goes along as a query parameter, or fills a `{key}` path token of the url and is then left out of the query (`/apps/filinq/api/documents/{fileId}/versions` opened as `?fileId=42` reads `.../documents/42/versions`). The source's own keys (`url`, the paths, the texts) are never read from the address, even when `queryParams` names them. With `requiresInput: true` nothing is requested until the search box or one of the `searchFields` holds a value: the list stays empty and its count unknown, for an endpoint that refuses an empty search. `searchFields` declares the filters the endpoint takes, as a registered source does (`{ messageKind: { param: 'messageKind', single: true } }`), so a `filterStrip` or sidebar field narrows the endpoint's query. `facets` offers values the endpoint counts in its answer as a picker after the search (`[{ field, path, label?, allLabel?, labels? }]`, the answer holding `[{ value, count }]` at `path`, such as dossiq's postvak `channels`): each value with its count, `labels` naming a value through the app's translate, and the All choice (`allLabel`) taking the filter off. A choice is a page filter on `field`, so `searchFields` declares it, and a chosen value the narrowed answer no longer counts stays in the picker. `search` searches one term over several kinds (DqZoekresultaten): `sourceConfig: { term?, termQuery?: 'q', kinds: [...] }`, each kind `{ id, label, register, schema, titleField?, subtitleField?, statusField?, statusResolve?, linkedField?, linkedTemplate?, href?, limit? }` or `{ id, label, files: true }`; objects are searched with OpenRegister's `_search`, files with Nextcloud's unified search, the term defaults to the address's `?q=`, and the source draws All plus one quick filter per kind with its count. A kind's `label` goes through the app's translate. `statusResolve: { register?, schema, labelField? }` shows a referenced status by its label; the status column is a pill coloured by `sourceConfig.statusColorMap`. `linkedField` or `linkedTemplate` fills a "Linked" column (named by `sourceConfig.linkedLabel`). The page title and `countText` take `{term}`, the count line counts the active kind, and Kind and Linked are header filters (with `filterMenu`, the board's Filter button). Every column header sorts and carries a filter button (the source asks for header filters with `headerFilters` and for the page to order its rows with `sortsRows`); a header sort orders the rows already fetched. With `sourceConfig.kindAsText: true` the Kind column is plain text naming what one row is: each kind's `rowLabel` (translated; a template on the found object such as `"{objectType}"`), else the kind's label. Its header filter narrows on that text. An object kind with `contentSearch: true` also searches the text of the files attached to its records (OpenRegister's unified search provider, file arm, narrowed to the kind's register and schema, as the reader): a record found only in a file's text joins the results (one the reader may not read stays out), the Result cell draws the file's passage under the title with the term marked, and the kind's `contentNote` (translated, "hit in the content") stands under its Kind. A failing file arm leaves the field search standing. When a kind's files sit in another record's folder (a case document's file in its case's folder), `contentOwner: { schema, register?, fileField }` asks the file arm for that owner's schema instead and finds the kind's record by the hit's file id in `fileField` (`{ schema: 'case', fileField: 'fileId' }`), as the reader. `users` lists the members of a Nextcloud group (DqAfdelingen) with function (profile `headline`), roles (profile `role`), e-mail and today (an out-of-office period that runs now, `Absent until <date>`, else the user status message, present or away); pair it with `folderSidebar: { source: 'groups', filterField: 'group', groups?: [{ id, parent? }] }`, which lists the groups with their member counts. On All, before a group is picked and without `sourceConfig.group`, it lists every user the reader may list (all users for an admin, the users of their groups for a sub-admin). Listing a group needs an admin or its sub-admin. `organisations` lists the OpenRegister organisations the viewer belongs to (name, status, type, created; rows keyed on the uuid, so pair it with `rowRoute`; each row's `isActive` says whether it is the viewer's active organisation, for a row action's `visibleWhen`), and the same name on a CnDetailPage shows one organisation. |
| `sources` | Array | `[]` | Several schemas listed as one index: `[{ register?, schema, label?, limit? }]`. Every source is read at once and the rows show as one list, sorted together on `sortKey` / `sortOrder`, each carrying its type (the source's `label`, else its schema) under `_sourceType`. A source without `register` uses the page's `register`; a source that fails to load shows no rows while the others stay. Non-empty `objects` still wins. A `quickFilters` tab can carry its own source instead: `{ id, label, schema, register?, typeLabel?, limit? }` or `{ id, label, sources: [...] }`; while that tab is active the page lists its source(s) in the tab's own `columns` when it declares them, and switching tabs reads the new one. A tab can also read its own app endpoint: `{ id, label, entitySource: "endpoint", sourceConfig: { url, rowsPath, refusedText }, columns }`. While it is active the page reads that endpoint and shows the tab's `columns`; a row action of type `api-call` reads the active tab again afterwards, and a 403 shows the tab's `refusedText` in place of the rows while the other tabs stay reachable. A source's `register` or `schema` may be a route placeholder, `:<param>`: it takes that route parameter, a comma-separated value makes one source per entry, and a new value reads the sources again. Example: `{ "type": "index", "config": { "register": "mail", "sources": [{ "schema": "email", "label": "E-mail" }, { "schema": "letter", "label": "Letter" }], "sortKey": "received", "sortOrder": "desc" } }`. |
| `rowRoute` | String | `''` | Route name a clicked row opens on THIS app's router, overriding a named `entitySource`'s own navigation. A source knows where its rows live and navigates itself, which is right when the detail page belongs to another app: `tasks` sends a click to OpenRegister's task page. It is wrong for an app that ships its own page for those rows, and the `@row-click` event cannot recover it, because `openRow` calls `window.location.assign()` and the host's push never lands. Set it and the row pushes `{ name: rowRoute, params: { id } }` instead. Ignored when `entitySource` is not set. |
| `sourceConfig` | Object | `null` | Config handed to the named `entitySource`'s loader — e.g. `{ app: 'dossiq' }` scopes the `flows` source to one app's flows; `{ scope: 'pooled' }` scopes the `tasks` source. On a manifest page `CnPageRenderer` fills it with the resolved page config when none is set explicitly. Ignored when `entitySource` is not set. |
| `facetSource` | Object | `null` | Facets from their own endpoint: `{ url, params? }`. The endpoint answers with `{ dimensions: [{ key, label?, values: [{ value, label?, count, ids }] }] }` (or `{ facets: { key: { values } } }`). The sidebar shows the dimensions with counts, and ticked values (the page's active filters) narrow the rows to the ids they match, ticks of one dimension widening and different dimensions narrowing, with the counts recalculated for the visible rows. The ticked values narrow the rows the page has loaded and are not sent to the server, so with server paging a ticked value hides rows of the current page only; use it for lists that load whole. The endpoint is read again when `facetSource` changes. An unreadable answer leaves the sidebar empty and every row showing. Manifest example: `"config": { "register": "catalogue", "schema": "item", "facetSource": { "url": "/apps/myapp/api/facets", "params": { "register": "catalogue" } } }`. |
| `declaredFilters` | Array | `null` | Declared filters: `[{ field, type, label? }]`, `type` one of `search`, `year`, `number-range` and `date-range`. Each becomes a filter field of the side panel (the page's `sidebar.fields` still wins for the same field), which narrows the list and stays in the address like any other filter; a number range or date range takes a from and a to. A page with `filters` shows the side panel unless `sidebar.enabled` is `false`. Manifest example: `"config": { "register": "catalogue", "schema": "item", "declaredFilters": [{ "field": "year", "type": "year", "label": "Year" }, { "field": "amount", "type": "number-range" }] }`. |
| `filter` | Object | `null` | [Self-fetch mode](#self-fetch-mode) only — a base filter map applied to every fetch as a *fixed* filter (the user's facet filters can't override it). String values of the form `"@route.<name>"` or `":<name>"` resolve to `$route.params[<name>]`; other values pass through. Re-resolves when `$route.params` change. Fed from `pages[].config.filter` in the manifest path. No effect in consumer-managed mode. |
| `quickFilters` | Array | `null` | [Self-fetch mode](#self-fetch-mode) only — array of `\{ label, filter, default?, icon? \}` rendered as a tab strip above the table (see [CnQuickFilterBar](./cn-quick-filter-bar.md)). The active tab's `filter` is merged into every fetch *after* `filter` (the tab wins on a colliding key) and *before* the user's `activeFilters` (which still narrow within the active tab). String values follow the same `"@route.<name>"` resolution as `filter`. First entry with `default:true` (else index 0) is active on mount; switching tabs re-fetches at page 1 and emits `@quick-filter-change`. Under the board look an entry with `activeLabel` ("Pipeline: Sales") puts a removable chip with that text on the Active line and counts on the Filter badge while selected; removing it returns to the default tab. An entry with `visibleWhen` (the condition shape header actions take: reader groups, an endpoint, an installed app) shows that chip only once the condition holds for the reader; the filter still applies. Fed from `pages[].config.quickFilters`. |
| `quickFiltersFrom` | Object | `null` | Quick filters made from the values a field holds: `{ field, register?, schema?, labelField?, allLabel? }`. One grouped request reads the distinct values of `field` with their counts (within `filter`); the page draws "All" (or `allLabel`) plus one tab per value, the most frequent first, each with its count. With `register` and `schema` the values are record ids and each tab shows the record's `labelField` (else title or name), as for a case type per install (DqTeamwachtrij). Ignored when `quickFilters` is set. Fed from `pages[].config.quickFiltersFrom`. |
| `filterStrip` | Object | `null` | A second filter strip under the toolbar on one field: `{ field, label?, allLabel?, options?: [{ value, label }], showCount? }`. All and one pill per value (options, else the schema enum); a pill filters the list on that value, All clears it; with `showCount` each pill counts its rows within the active quick filter (manifest: `config.filterStrip`) |
| `quickFilterMode` | String | `'chips'` | How the quick filters render: `'chips'` (pill strip) or `'dropdown'` (a single `NcSelect`; the empty-filter "All" tab is dropped). Fed from `pages[].config.quickFilterMode`. |
| `quickFilterStyle` | String | `'chips'` | Chips mode: `'chips'` (pills) or `'tabs'` (underlined tabs, each count in a pill). Fed from `pages[].config.quickFilterStyle`. |
| `quickFilterMultiple` | Boolean | `false` | Allow several quick filters active at once. Selected tabs' filters are OR-ed together into the fetch (same field → array value → `field[]=` IN query). Fed from `pages[].config.quickFilterMultiple`. |
| `viewSwitch` | Array | `null` | Board look only: the segments the view switch draws (`table`, `cards`, `board`, `map`), always in that order. A listed mode the page cannot open (no board config, no `mapConfig`) is drawn disabled with the tooltip "not available on this list". Fed from `pages[].config.viewSwitch`. |
| `viewSwitchLinks` | Object | `null` | Board look: view switch segments that open another page, by mode (`table`, `cards`, `board`, `map`): `{ board: { route, params?, query? } }` or `{ map: { href } }`. The segment is a link in its place in the switch, for a board or a map that is a page of its own; a mode the page opens in place stays a button (manifest: `config.viewSwitchLinks`) |
| `quickFilterMaxVisible` | Number | `0` | Chips mode only: how many quick-filter pills render inline before the rest move behind one more chip — a `⋯` pill that opens a panel of the hidden lenses. `0` renders every tab, which wraps the actions bar onto a second line once a page declares more than a handful. The visible set is the first *n* entries of `quickFilters`. Fed from `pages[].config.quickFilterMaxVisible`. |
| `filterLabels` | Object | `{}` | How the Active line names a filter: per filter key an optional `label` (the field) and `values` (value to text), both through the app's translate, e.g. `{ isFinalStatus: { label: 'Status', values: { false: 'Ongoing' } } }`. Wins over the schema title, the sidebar field title and `enumLabels`. A range filter (`{from, to}`, or `key[gte]`/`key[lte]`) is one chip, "1 tot en met 31 oktober", with locale dates; with `relative: true` on its entry a range from today reads "vandaag", "binnen 7 dagen" or "deze week". Several values read as a locale list ("actief en verlopend"). Fed from `pages[].config.filterLabels`. |
| `quickFilterPlacement` | String | `''` | Where the quick-filter chips sit (`pages[].config.quickFilterPlacement`). `'toolbar'` keeps them on one row with the Filter button and the view switch, in whatever width that row has beside a side panel (DqTeamwachtrij): the chips take the room the buttons leave, and those that do not fit move into the overflow chip. The default leaves the layout as it was. `'row'` puts them on a row of their own above the toolbar, wrapping onto more lines instead of folding into the overflow chip (DqTeamwachtrij); beside a side panel the row sits in the list column. |
| `quickFilterPlacementByView` | Object | `null` | The quick-filter placement per view mode (`pages[].config.quickFilterPlacementByView`): `{ table?, cards?, board?, map? }`, each a `quickFilterPlacement` value. A view it does not name keeps `quickFilterPlacement` (dossiq's case list: `{ board: 'toolbar', map: 'toolbar' }` for DqWerkbord and DqZakenKaart, the table and cards views as DqZaken draws them). |
| `searchPlacement` | String | `''` | Where the board look's search field sits (`pages[].config.searchPlacement`). `'toolbar'` puts it on row 1, before the Filter button and the view switch, taking the room they leave (DqTeamwachtrij); the default opens row 2 with it. No effect outside the board look. |
| `pagination` | Object | `null` | Pagination state (`\{ currentPage, totalPages, totalItems, pageSize \}`) |
| `loading` | Boolean | `false` | Loading state |
| `loadingText` | String | `'Loading…'` | Accessible label for the loading spinner (NcLoadingIcon aria-label) |
| `selectable` | Boolean | `true` | Enable row selection checkboxes |
| `hideTableHeader` | Boolean | `false` | Draw the table without its column-header row (manifest `config.hideTableHeader`), for a list the board draws as plain rows (DqTeamwachtrij). Pair it with `selectable: false` for no checkboxes. |
| `fitWidth` | Boolean | `false` | Fit the table to the page (manifest `config.fitWidth`): the title column takes the width the other columns leave and cuts a long title with an ellipsis at its end, the other columns keep their content on one line. Without it the board-look list fixes the title at 18%, so a page with many columns cut a long title to a few letters. |
| `stackOnNarrow` | Boolean | `true` | Draw the table's rows as cards when the table is narrower than 600px of its own box (manifest `config.stackOnNarrow`): on a phone, or in a narrow split pane. The column that names the row is the card heading, the other columns label and value lines, the selection box and row actions stay in the card. `false` keeps the table at every width. See [CnDataTable](./cn-data-table.md). |
| `rowClickToView` | Boolean | `false` | When true, a row/card click emits `row-click` (to open/navigate) even while `selectable` — selection then via the checkbox only. Only takes effect when something can open the row (a `row-click` listener, or a named source that routes its rows); otherwise the click selects, so it is never dead. With `selectable: false` a click always emits `row-click`. Manifest-driven pages set this automatically when a matching detail page, `rowRoute` or split view exists, and ignore an explicit `true` when none does. |
| `selectedIds` | Array | `[]` | Currently selected IDs |
| `viewMode` | String | `'table'` | `'table'`, `'cards'`, or `'map'`. The `'map'` mode is only offered when the page opts in — see [Map view mode](#map-view-mode). |
| `mapConfig` | Object | `\{\}` | Marker geometry mapping for the opt-in [map view mode](#map-view-mode), mirroring manifest `config.map` 1:1: `\{ latField, lngField, geoField?, popupField?, center? \}`. When non-empty (and not excluded by `viewModes`), a third "Map" toggle segment appears. `latField`/`lngField` are object (or `@self`) property paths (dotted paths supported); `geoField` is an alternative GeoJSON Point property that wins over lat/lng; `center` is a `[lat, lng]` fallback for an empty set. `zoom` is the map's initial zoom. `list: \{ title, sub?, pills?, due? \}` draws a numbered list beside the map, both in one framed card (DqZakenKaart): `title`, `sub` and `due` are field templates per row, a pill is `\{ path?, text?, map?, colorMap? \}`. The pins carry the list's numbers, the row under the pointer is marked on both, the rows without a place are counted under the list with a link to the table, and the count line adds "· N with an address on the map". `plotAll`, `markerColor` and `count` are in [Map view mode](#map-view-mode). |
| `mapLabel` | String | `''` | Label for the map view-toggle segment (defaults to "Map"). Fed from `pages[].config.mapLabel`. |
| `mapIcon` | String | `''` | MDI icon name for the map view-toggle segment (defaults to the built-in map-marker icon). |
| `calendar` | Object | `\{\}` | The opt-in [calendar view mode](#calendar-view-mode), mirroring manifest `config.calendar`: `\{ dateField, endDateField?, titleField?, groupBy?, view?, days?, dayStart?, dayEnd?, availabilityField? \}`. The segment appears only when `viewModes` lists `calendar` and `dateField` is named. |
| `viewModes` | Array | `null` | Explicit whitelist of toggle segments to offer, e.g. `['table', 'cards', 'map', 'calendar', 'tree']` ([tree](#tree-view-mode) needs a schema with a hierarchy, or an endpoint source with `sourceConfig.childrenPath`). Fed from `pages[].config.viewModes`. When set it takes precedence over inferred availability (map otherwise appears iff `mapConfig` is non-empty). |
| `gallery` | Object | `null` | The opt-in [gallery view mode](#gallery-view-mode), mirroring manifest `config.gallery`: `\{ coverField?, titleField?, cardFields?, cardSize? \}`. The segment appears only when `viewModes` lists `gallery` and this block is set. |
| `sortKey` | String | `null` | Current sort column key. `null` means no column is actively sorted. |
| `sortOrder` | String | `'asc'` | `'asc'`, `'desc'`, or `null` (no sort) |
| `sortKeys` | Array | `[]` | External/host-controlled multi-column sort key list, `[{ key, order }, …]`; mirrors `sortKey`/`sortOrder` for shift+click multi-sort. In self-fetch mode the active multi-sort is instead persisted to and restored from `$route.query._order`. |
| `defaultSort` | Array | `[]` | Default multi-key **client-side** sort applied to the already-loaded rows whenever no explicit column sort is active (no `sortKey`). Each entry is `\{ field, order? \}` with `order` one of `'asc'` / `'desc'` (default `'asc'`); rows compare by the first field, ties broken by the next, etc. (type-aware: numbers numerically, dates by timestamp, else `localeCompare`; empties sort last). Clicking a sortable header takes over and suppresses this default. Fed from `pages[].config.defaultSort`. Useful for a fixed presentation order such as group-by-type-then-name. |
| `rowKey` | String | `'id'` | Unique row identifier field |
| `rowIcon` | String \| Function | `null` | Optional leading icon for every table row — a static MDI icon name or `(row) => iconName`. Forwarded to `CnDataTable`. Fed from the manifest as `pages[].config.rowIcon`. |
| `activeOrganisation` | Object \| null | `null` | Optional multi-tenant binding from a tenant-switcher higher in the tree. When the bound organisation changes, CnIndexPage calls `store.setActiveTenantOrganisation(uuid)` so the next `fetchCollection()` stamps the new `X-OpenRegister-Organisation` header and the in-memory list caches are cleared. Leave `null` for single-tenant pages. See [Multi-tenancy guide](../multi-tenancy.md). |
| `collectionUrl` | String | `''` | Self-fetch only. List from this endpoint instead of `/api/objects/{register}/{schema}`, for a list that mixes several register/schema pairs. See [Mixed-schema collections](#mixed-schema-collections-collectionurl). |
| `columns` | Array | `[]` | Manual column definitions (overrides schema) |
| `excludeColumns` | Array | `[]` | Schema columns to hide |
| `includeColumns` | Array | `null` | Schema columns to show (whitelist) |
| `columnOverrides` | Object | `\{\}` | Per-column overrides, keyed by column key. Also applied to a schema column the person turns on in the sidebar's Columns tab, and to its label in both column pickers |
| `actions` | Array | `[]` | Custom row action definitions. Each entry accepts the runtime `{label, icon, handler, …}` shape (function-typed `handler` fires directly) AND the manifest shape with a string `handler` resolved through the v2 `registry` first, then `customComponents` — see "Action handlers" below. An entry may also be a `"builtin:view"` / `"builtin:edit"` / `"builtin:copy"` / `"builtin:delete"` placeholder that puts that built-in at its position — see [Placing built-in row actions](#placing-built-in-row-actions). |
| `returnAction` | String \| Object | `null` | Finishes a hosted sign-in started by a `connect` row action: a URL, or `{ url, method?, successMessage?, errorMessage? }`. When the page opens with `connected=ok` in its query it is called once with the route's `:id` as `@objectId` and the list reloads; any other `connected` value shows an error note and calls nothing. Example: `"returnAction": "/apps/pipelinq/api/social-accounts/@objectId/attach"` on a page with route `/social-accounts/:id?`. |
| `customComponents` | Object | `null` | Custom-component / handler registry. When set takes precedence over the injected `cnCustomComponents` from a CnAppRoot ancestor. Used to resolve `actions[].handler` registry names (manifest-actions-dispatch). Named handlers resolve out of the v2 `registry` (a `kind: "handler"` entry) FIRST and fall back to this map. |
| `emptyText` | String | `'No items found'` | Empty state message |
| `lenses` | Object \| null | `null` | Personal-lens report (`@self.lenses`) of the list on screen, for a host that fetches itself; self-fetch mode reads it from the store. A lens with `available: false` makes the empty state say why ("This server does not keep track of what you open.", "Log in to see what you opened recently.", "Your recent items are not available right now."). Needs openregister#4514. |
| `lensReasonTexts` | Object \| null | `null` | App wording for an unavailable lens, keyed `<lens>.<reason>` or `<reason>`. |
| `searchRefusalHint` | String | `''` | Self-fetch only. What to do after a search the server refused for its grammar, through the app's translate; the default explains AND, OR, NOT and quotes. See [A refused search](#a-refused-search). |
| `rowClass` | Function \| Array | `null` | CSS class(es) for a row: a function `(row) => string`, or (manifest `config.rowClass`) rules `[{ when: { field, op?, value }, class }]`, each adding its class to a row whose field compares to the value with the `visibleWhen` operators; two dates compare as moments, so `{ when: { field: "dueAt", op: "lt", value: "@today" }, class: "cn-row--overdue" }` marks an overdue task (DqTaken). A `when` list holds when every condition holds: `[{ field: "expectedCloseDate", op: "lt", value: "@today" }, { field: "status", value: "open" }]` marks an open lead past its date and not a won one. The class is the app's to style. |
| `rowGroups` | Object | `null` | The table's rows in sections by one field, each opened by a head that names the group (manifest `config.rowGroups`). Forwarded to CnDataTable `rowGroups`; see [Rows in sections](#rows-in-sections-by-a-field). |
| `dateBuckets` | Object | `null` | The table's rows under date bucket headings (manifest `config.dateBuckets`): `{ field, buckets: [{ key, label, before? }], noDateLabel? }`. A bucket ends `before` days after the start of today (`0`: before today, `7`: before the same day next week); one without `before` takes the rest. Forwarded to CnDataTable `dateBuckets`. Example: `{ "field": "dueDate", "buckets": [{ "key": "overdue", "label": "Overdue", "before": 0 }, { "key": "week", "label": "This week", "before": 7 }, { "key": "later", "label": "Later" }] }`. |
| `parentField` | String | `''` | The row field that names a row's parent row (manifest `config.parentField`). A child row is shown under its parent, indented, and a parent has a toggle that folds its children. Forwarded to CnDataTable `parentField`; see [Child rows under their parent](#child-rows-under-their-parent). |
| `addLabel` | String | `''` | Add button label |
| `inlineActionCount` | Number | `2` | Number of inline action buttons before overflow menu |
| `showMassImport` | Boolean | `true` | Show mass import action |
| `showMassExport` | Boolean | `true` | Show mass export action |
| `showMassCopy` | Boolean | `true` | Show mass copy action |
| `showMassDelete` | Boolean | `true` | Show mass delete action |
| `allowExport` | Boolean | `false` | Opt-in flag for the native Export menu (CSV/Excel) rendered next to the Add button. Renders only when `true` AND the resolved schema is flagged `exportable: true` (top-level or `configuration.exportable`); navigates to `GET /apps/openregister/api/objects/{register}/{schema}/export`, passing the list's own query (without paging) as filters. Distinct from `showMassExport`, which exports the fetched/selected rows via a blob download instead. |
| `allowSavedViews` | Boolean | `false` | Opt-in flag for the saved-views control (saved-views-ui): a Views dropdown listing the user's OpenRegister saved-search views (`GET /apps/openregister/api/views`). Applying a view writes its stored filters/search/sort into the route query (non-underscore keys are filters; `_search` and `_order` are reserved); "Save current view…" persists the current route-query state via `POST /apps/openregister/api/views` and toasts either way, naming the view (a failure also keeps the dialog open with the reason); own views can be deleted after confirmation. Emits `apply-view` when a view is applied. |
| `viewCounts` | Boolean \| Array | `false` | Which saved views show how many records they match: `true` for all of them (the tabs named in `viewTabs` and the entries in the views control), or a list of view ids. Off by default, so no count request is made. A quick filter opts in on its own entry with `showCount: true`. Entries that filter the same single field share one grouped request. |
| `savedViewsScope` | String | `''` | Which pages share this page's saved views. By default a view is shared by every page over the same `register` and `schema` and shown on no other page, since a view is filters over one schema's fields. Set a name to share views across pages over different sources, or to keep two pages over one source apart. Written into the saved view's `query.scope` on save; views saved before scoping existed carry no scope and stay visible everywhere. |
| `actionsFrom` | String | `''` | `openregister` adds to the selection strip every action OpenRegister offers on the bulk surface of this schema (`GET /api/object-actions/{register}/{schema}`, actions whose `surfaces` include `bulk`). Choosing one posts `{ ids, inputs }` to `/api/object-actions/{register}/{schema}/{action}` in one request; a `202` reads as queued. A manifest `bulkActions` entry with `type: "object-action"` and `action: "<key>"` runs the same way. |
| `actionsInclude` | Array | `[]` | The action keys `actionsFrom` offers, in this order. Empty offers them all. |
| `bulkEdit` | Object | `null` | `{ fields: ['status', 'theme'] }` adds **Change a field** to the selection strip: the user picks one of these properties, sets one value (or clears it) and applies it to every selected row as one previewed OpenRegister bulk job ([CnBulkEditDialog](./cn-bulk-edit-dialog.md)). With `{ fields: 'schema' }` it offers the listed schema's settable properties instead (single plain values that are not read-only, hidden, immutable, a relation or a per-row format), for a page whose schema the reader picks. Hidden when the instance's `/api/bulk-actions` lacks `openregister:set-properties` |
| `bulkModalProps` | Object | `null` | Props every declared bulk dialog (`bulkActions[]` with a `target`) receives, merged under the entry's own props and over `selectedIds` and `count`. [CnIndexSourcePage](./cn-index-source-page.md) sets it to the reader's `{ register, schema }` pick |
| `bulkTransitions` | Boolean | `false` | Adds **Run a step** to the selection strip: the lifecycle actions the selected rows allow, each with how many rows allow it, run as one previewed bulk job. Hidden when the instance lacks `openregister:transition` |
| `jobsHref` | String | `''` | Where the running bulk jobs are listed (OpenRegister: its Operations page). When a Change a field or Run a step dialog closes over a job that is still writing, the page shows "1 job running" above the list as a link here (plain text without it) until the job stops, then re-reads the list and emits `bulk-edit-done` |
| `listQuery` | Object | `null` | A host-managed list's own request (filters, search, sort; paging is dropped). With a bulk edit on, it lets the page offer **Select all N matching**, and the job selects by this query. A self-fetched list ignores it |
| `scan` | Object | `null` | Find a record by its code (`config.scan`): `{ enabled, field, onMatch?, formats? }`. A [scan field](./cn-scan-field.md) above the list reads a code from the camera or the keyboard and filters the list on `field` through the address. With `onMatch: "open"` a single match opens its record (as the View action does). No match says "No record has this code." |
| `recordTemplates` | Boolean | `false` | Offer OpenRegister's record templates of this register and schema on the create form (`config.recordTemplates`): a "Start from a template" picker fills the form. See [CnFormDialog](./cn-form-dialog.md#starting-from-a-template). |
| `deleteDialog` | Object | `null` | The words of the single-item delete dialog: `{ title?, message?, description? }`, each through the app's translate. `message` is the question (`{name}` is the item), `description` a muted line under it saying what else the delete removes. Unset keys keep the defaults. Manifest: `config.deleteDialog`. |
| `savedViewsShareGroups` | String \| Array | `'all'` | Which groups a saved view can be shared with: `all` offers every group Nextcloud's sharee API answers, `mine` only the groups the current user is in, an array only the groups it names by id. People can be picked either way. Manifest: `config.savedViewsShareGroups`. |
| `massActionNameField` | String | `'title'` | Field for display names in mass action dialogs |
| `nameFormatter` | Function | `null` | Optional function `(item) => string` to format item names in dialogs. Overrides `massActionNameField` when provided. Passed to all delete and copy dialogs. |
| `exportFormats` | Array | `[]` | Available export formats |
| `importOptions` | Array | `[]` | Import dialog options |
| `showFormDialog` | Boolean | `true` | Enable built-in create/edit form dialog |
| `createModal` | String | `''` | Registry key of a `kind: 'modal'` entry that the Add button and `?action=create` open instead of the built-in form dialog, so an index page can share a dedicated create dialog with, say, a dashboard `open-modal` header action. Edits keep the form dialog. A link with `?new=1` (for example `/tickets?new=1`) opens the same dialog once after the page mounts, for a user who may add (`showAdd` not `false`); a page without `createModal` opens its built-in form dialog. `new` is then removed from the address with `router.replace`, other query parameters kept, so a reload or Back does not open it again. Without the right to add, nothing opens and `new` is still removed. Needs a CnAppRoot ancestor to mount the modal; without one Add falls back to the form dialog. In a manifest: `"config": { "createModal": "ClientCreateDialog" }`. |
| `showRequestFeature` | Boolean | `true` | Show the built-in "Request a feature" entry in the CnActionsBar overflow. Opens the CnSuggestFeatureModal with `surface: "index:<schema>"`. Requires a CnAppRoot ancestor (repo inject) to open — warns + no-ops otherwise |
| `useAdvancedFormDialog` | Boolean | `false` | Use [CnAdvancedFormDialog](./cn-advanced-form-dialog.md) for create/edit (properties table, JSON tab, optional metadata) instead of CnFormDialog |
| `createOverride` | Function | `null` | Opt-in async create hook. When set, a **create** confirmed from the built-in form dialog calls `await createOverride(formData, ctx)` instead of the store / self-store `saveObject`. The override owns persistence (e.g. an app posting through a contact-aware endpoint that fills a required FK before saving to OpenRegister) and must return the created object on success (falsy = failure; throwing surfaces the error in the dialog). `ctx` is `{ register, schema, objectType, effectiveSchema }`. Edits are never routed here; when absent, create behaviour is unchanged. See [Per-schema create-override hook](#per-schema-create-override-hook). |
| `saveEndpoint` | Object | `null` | Save the built-in form through the app's own endpoint instead of the object store (manifest `config.saveEndpoint`): `{ create?, update?, updateMethod?, fields?, errorField? }`. `create` is POSTed; `update` (with `{id}` or `:id` for the edited object's id) is sent with `updateMethod` (default `PATCH`). `fields` limits the body to those keys. A 400/422 keeps the form open: an `{errors: {field: msg}}` body marks those fields, an `{error}` body lands on `errorField` when set; any other refusal fails the save with the body's `error`. A `createOverride` still wins for a create. See [Saving through the app's endpoint](#saving-through-the-apps-endpoint-saveendpoint). |
| `form` | Object | `null` | The built-in form's fields for a page without an OpenRegister schema, such as a list over the app's own endpoint (manifest `config.form`): `{ fields: [{ key, label?, type?, required?, description?, enum?, format?, widget?, default? }] }`. The form shows the fields in this order; `type` defaults to `string`. A page schema, when there is one, still wins. Pair it with `saveEndpoint` so the form saves to the app's endpoint. |
| `formTitle` | String \| Object | `''` | The built-in Add/Edit form's title instead of "Create \{schema\}" / "Edit \{schema\}" ("New segment"). A string for both, or `{ create, edit }` per mode; through the host `cnTranslate`. |
| `formConfirmLabel` | String \| Object | `''` | The built-in form's confirm button instead of "Create" / "Save" ("Create segment"). Same shape as `formTitle`. |
| `showViewAction` | Boolean | `true` | Show the built-in View row action. It is left out of a row's menu whenever a click on that row already opens its detail page (the menu offers Edit instead); a row with no detail page keeps it. Emits a dedicated `@view` event — independent of `@row-click`. Set to `false` when the row has no separate "open detail" target. On a named `entitySource` page the effective default is `false` — the source's own open action navigates to the detail page, which is the view; an explicit prop still wins. |
| `viewTo` | Function | `null` | `(row) => location \| null`: where the View row action links to. When it returns a location, View renders as a real link (middle-click, copy link) and does not emit `@view`; when it returns null, View stays a button that emits `@view`. Manifest pages get it from CnPageRenderer, pointing where a row click opens. |
| `showEditAction` | Boolean | `true` | Show the built-in Edit row action. On a named `entitySource` page the effective default is `false` — a source has no schema, so the form modal could only render empty; the source declares its own Edit, which navigates. An explicit prop still wins. |
| `editOpensDetail` | Boolean | `false` | Send the Edit row action to the record's detail page (emits `@edit-open`) instead of opening the edit modal. Opt-in only — `CnPageRenderer` does **not** derive it, because `@edit-open` is bound to the same navigation as a row click, so an Edit that routes only repeats the row click (the split pane, or the detail page) and the form stops being reachable from the list. Declare it per page when the modal cannot express the record. |
| `showCopyAction` | Boolean | `true` | Show copy row action. On a named `entitySource` page the effective default is whether the source implements `copyRow` (the built-in copy dialog then confirms through it); an explicit prop still wins. |
| `showDeleteAction` | Boolean | `true` | Show delete row action. On a named `entitySource` page the effective default is whether the source implements `deleteRow` (the built-in delete dialog then confirms through it); an explicit prop still wins. |
| `excludeFields` | Array | `[]` | Form fields to hide |
| `includeFields` | Array | `null` | Form fields to show (whitelist) |
| `fieldOverrides` | Object | `\{\}` | Per-field overrides |
| `requiredFields` | Array\|Object | `null` | Extra required field keys for the built-in form dialog: a list, or a map from schema slug (or id) to a list. Manifest `config.requiredFields` |
| `formSize` | String | `'normal'` | NcDialog size for the built-in Add/Edit form dialog (`'small'`/`'normal'`/`'large'`) |
| `formColumns` | Number | `1` | How many columns the built-in Add/Edit form flows its fields into (`1` or `2`) |
| `createDefaults` | Object | `null` | Seed values for the built-in create dialog only (never edit). Resolves `@me`/`@now`/`@today` at any depth; `@object.*`/`@workspace.*`/`@config.*` are not resolved here and pass through unchanged. |
| `createQueryFields` | Array | `[]` | Field names the address may seed into the create dialog: `?action=create&<field>=<value>` opens it with that field set and removes the key from the address. A value the field's `enum` does not list is ignored. |
| `createSuccessRoute` | String \| Object | `null` | Route opened after a successful create from the built-in Add dialog; the created object's id is merged into the params. |
| `createSuccessMessage` | String | `''` | Toast shown after a successful create from the built-in Add dialog. |
| `showAdd` | Boolean | `true` | Show the Add button in the actions bar |
| `addVisibleWhen` | Object | `null` | Show the Add button only for readers this condition holds for (reader groups, an endpoint such as `/api/me`, an installed app). The button stays hidden until the answer is in, and when the request fails. In a manifest it sits in `config.actionToggles`. |
| `addDisabled` | Boolean | `false` | Disable the Add button (e.g. when required selections are missing) |
| `refreshDisabled` | Boolean | `false` | Disable the refresh button (e.g. when required selections are missing) |
| `subscribe` | Boolean | `true` | [Self-fetch mode](#self-fetch-mode) only — auto-subscribe to live collection updates for the page's register/schema scope and refetch (coalesced) on remote changes. Set `false` (manifest: `config.subscribe: false`) for static views. See [Live updates](#live-updates--collection-subscription). |
| `showViewToggle` | Boolean | `true` | Show table/card view toggle |
| `inlineSearch` | Boolean | `false` | Show an inline search field in the actions bar (manifest: `config.inlineSearch`). The field takes the place of the "Showing X of Y" counter unless `showCountWithSearch` is set |
| `search` | Boolean | `true` | `false` draws no inline search in the actions bar, also in the board look, which otherwise draws one on every index page (manifest: `config.search`). Wins over `inlineSearch`. |
| `live` | Array | `[]` | Object types whose live changes the list follows (manifest `config.live`, e.g. `["lead", "ticket"]`): it subscribes through the object store's live updates and reads the list again half a second after the last change, so a card a colleague moved moves here too. It lets go when the page leaves. |
| `appConfig` | Object | `{}` | The app config `@config.<key>` tokens resolve against (manifest: `config.appConfig`), as on the dashboard and detail pages, merged over a config an ancestor provides on `cnAppConfig`. A quick filter's `filter` and its `label` / `activeLabel` take the token: `"Residence @config.municipality"` reads "Residence Zuiddrecht" (board DqContacten); the label is translated first, and a key the config does not hold leaves the token as written. A date token can take a setting as its day count (`"@today-{@config.lead_stale_threshold_days}d"`), and `footerNote` names `@config.<key>` values the same way. |
| `showCountWithSearch` | Boolean | `false` | Keep the "Showing X of Y" counter visible beside the inline search field, after the search and any `#after-search` controls; forwarded to `CnActionsBar` (manifest: `config.showCountWithSearch`). Only relevant with `inlineSearch` |
| `filterMenu` | Boolean | `false` | Show a filter menu (funnel) in the table header listing each enum/badge column's values as toggleable facet filters (manifest: `config.filterMenu`). Under the board look on a page without a filter sidebar it is the toolbar's Filter button, which carries the number of active filters as a badge while any is active |
| `columnMenu` | Boolean | `false` | Show a column menu (columns button) in the table header listing every governed column as a visibility checkbox — the in-table equivalent of the sidebar's Columns tab (manifest: `config.columnMenu`). See [Filter and columns: table header vs sidebar](#filter-and-columns-table-header-vs-sidebar). |
| `searchInFiles` | Boolean | `false` | Show an "Also search inside files" switch beside the search box (manifest: `config.searchInFiles`). On, a search that has a term also sends `_content_search=true` (OpenRegister file-content search, capped at 50 candidates, noted under the list), and a row found through a file shows "Found in \{file\}" from `@self.matchedFile`. The switch is kept in the route as `contentSearch=1`. |
| `relatedFieldFilters` | Object | `null` | Filters over a type's own declared fields beside the search ([CnRelatedFieldFilters](./cn-related-field-filters.md)): `{ definitions: { register, schema, filter }, related: { schema, backref, definitionKey?, valueKey? } }`. Manifest: `config.relatedFieldFilters`. |
| `searchPlaceholder` | String | `''` | Placeholder for the inline search field (manifest: `config.searchPlaceholder`) |
| `cardsLabel` / `tableLabel` | String | `''` | View-toggle option labels, e.g. "Tiles" / "List" (manifest: `config.cardsLabel` / `config.tableLabel`) |
| `cardsIcon` / `tableIcon` | String | `''` | MDI icon names for the view-toggle options (manifest: `config.cardsIcon` / `config.tableIcon`) |
| `store` | Object | `null` | Store instance for automatic save integration. When provided with `objectType`, the form dialog saves directly to the store via `store.saveObject()` instead of only emitting `create`/`edit`. The object type must already be registered in the store via `registerObjectType()`. |
| `objectType` | String | `''` | Object type slug for store integration (e.g. `\${registerId}-\${schemaId}`). Required when `store` is set — a console warning is emitted if missing. |
| `sidebar` | Object | `null` | Manifest-driven sidebar configuration. When set with `enabled: true`, CnIndexPage auto-mounts an embedded `CnIndexSidebar` and forwards its props. Shape: `\{ enabled, show?, columnGroups?, facets?, showMetadata?, search? \}`. `show` (default `true`) is the visibility gate — set `false` to hide the configured sidebar without removing config. When unset (the default), the legacy slot-based pattern is preserved — consumers wire their own `CnIndexSidebar` at the App.vue level. See [Manifest-driven sidebar](#manifest-driven-sidebar) below. |
| `searchValue` | String | `''` | Current search term forwarded to the embedded sidebar (only relevant when `sidebar.enabled`). |
| `visibleColumns` | Array | `null` | Currently visible column keys forwarded to the embedded sidebar (only relevant when `sidebar.enabled`). |
| `activeFilters` | Object | `\{\}` | Currently active facet filters `\{ fieldName: [values] \}` forwarded to the embedded sidebar (only relevant when `sidebar.enabled`). |
| `register` | String | `''` | Effective register slug for the page. Forwarded as a prop to the resolved `cardComponent` so bespoke card UIs can match the schema → register pair. Manifest-driven path: `pages[].config.register` flows in via `CnPageRenderer`. |
| `offlineTakeAlong` | Boolean | `false` | The manifest takes this page's register and schema along (`offline.takeAlong`; `CnPageRenderer` sets it). Offline, the page shows the downloaded rows with "You are offline. Showing 12 records downloaded at 08:14.", searches and sorts them on the device, turns selection and saved views off, and shows "The records on this device have expired. Connect to download them again." for an expired set. False: the offline database is never opened. See [Offline manifest](../integrations/offline-manifest.md). |
| `cardComponent` | String | `''` | Optional name of a consumer-provided card component (registered in the v2 `registry` — any kind carrying a `component` — or in the legacy `customComponents` map on `CnAppRoot`) to render in place of the default `CnObjectCard` when the page is in card-grid view mode. Resolution priority: `#card` scoped slot → `cardComponent` registry entry → default `CnObjectCard`. Unknown names log a `console.warn` once and fall back to the default so a misconfigured manifest never blanks the grid. See [Bespoke card-grid](#bespoke-card-grid-via-cardcomponent) below. |
| `customComponents` | Object | `null` | Optional explicit `customComponents` registry. Overrides the registry injected from `CnAppRoot` via `cnCustomComponents`. Mostly used by unit tests; production consumers register components on `CnAppRoot` instead. |

## Export follows the list

The Export menu (`allowExport`) and the mass-action Export export the rows the list is showing, not the whole schema.

- **The menu** sends the query the list itself sends: search, sort, facet filters, the page's fixed `filter` and the active quick filter, without paging (`_limit` and `_page` are dropped). A host-managed list (`objects` passed in) has no such query and keeps forwarding the route's.
- **The flag** that enables the menu is read from the schema's top-level `exportable`, then from `configuration.exportable`. The top-level field wins when both are set; a schema flagged in neither place keeps the menu hidden. (OpenRegister has to keep one of the two; until it does, the menu does not appear on a real instance.)
- **The mass export** exports the selected rows (as `ids[]`) when rows are selected, and the rows matching the list's query otherwise. The dialog says which, with the count, before the user confirms ([`CnMassExportDialog`](./cn-mass-export-dialog.md) `scopeText`).

## Calendar view mode

`viewMode` also accepts `calendar`: the current filtered rows on a month calendar by a date field ([`CnObjectCalendar`](./cn-object-calendar.md)). Opt in through `config.viewModes` and name the fields:

```json
{
  "viewModes": ["table", "calendar"],
  "calendar": { "dateField": "inspectionDate", "endDateField": "inspectionEnd", "titleField": "address" }
}
```

With `endDateField` an entry spans every day from the start to the end. In calendar mode the page adds the visible month to the list query (`dateField[gte]` and `[lte]`, or with an end field the overlap `dateField[lte]` and `endDateField[gte]`), asks again when the month changes, and fetches one page sized to the month; leaving calendar mode removes the range and restores the page size, so the table is never narrowed. A click on an entry opens the record as a row click does. A busy day's "+N" button switches to the table filtered to that day. Nothing here reschedules a record: dragging an entry to another day is not offered. Applying a saved view only changes the list filters, so the same month query is used; the `/api/views/{id}/calendar` endpoint is not called.

### Week view

With `"view": "week"` the calendar is a time grid of one week ([`CnWeekGrid`](./cn-week-grid.md)): the days as columns (Monday to Friday, or all seven with `"days": 7`) and one row per hour from `dayStart` (default 8) up to `dayEnd` (default 18). A row lands on the day and hour of its `dateField`; a row that only has a day, or an hour outside the grid, is not drawn. A row whose `availabilityField` is truthy gets an "Available" pill, so open slots read differently from booked ones. The page asks its source for the visible week as `start` and `end` (an endpoint source) or as the date-field window (an object source), starting with this week and again when the user moves to the previous or next week. A click on an entry opens the record as a row click does.

```json
{
  "viewModes": ["table", "calendar"],
  "calendar": { "dateField": "start", "titleField": "name", "view": "week", "dayStart": 8, "dayEnd": 17, "availabilityField": "free" }
}
```

## Gallery view mode

`viewMode` also accepts `gallery`: the current filtered rows as cards with a cover image. Opt in through `config.viewModes` and declare the gallery:

```json
"config": {
  "viewModes": ["table", "gallery"],
  "gallery": { "coverField": "photo", "titleField": "name", "cardFields": ["place", "year"], "cardSize": "large" }
}
```

The cover field holds a file, a list of files (the first one is used) or an image URL. A file is shown as a preview thumbnail of the card size, served through the record's own file route, so the reader's access to the record is checked. Without `coverField` the schema's own image field is used. A card lists at most four `cardFields`. `cardSize` is `small`, `medium` (the default) or `large`. A click opens the record, without the cover the card was given.

## Tree view mode

`viewMode` also accepts `tree`, for a schema that declares a hierarchy in its configuration (`x-openregister-hierarchy: { parent: "<property>" }`). The segment appears only when `viewModes` (or `availableViewModes`) lists `tree`, the schema declares the hierarchy and the page has a `register`:

```json
{
  "viewModes": ["table", "tree"]
}
```

The tree reads OpenRegister one level at a time: the roots (`_roots=true`, with readable records whose parent the reader cannot see shown at the top and marked), and a branch, by the parent property, the first time it is opened. Every request asks for `@self.childCount`, so a branch can be opened without loading it first. The node label is the schema's `objectNameField`, else the record's name. Choosing a record opens it as a row click (`row-click`), never as a selection. Arrow keys open and close branches. The open branches are kept while the page stays loaded, so going back from a record shows the tree as it was.

### A tree from an endpoint that nests its rows

An index over an app endpoint (`entitySource: "endpoint"`) can draw a tree too, when the endpoint answers the whole tree in one request with each row's children nested in it. Name that field as `sourceConfig.childrenPath`:

```json
{
  "entitySource": "endpoint",
  "sourceConfig": {
    "url": "/apps/shillinq/api/v1/accounts/hierarchy",
    "childrenPath": "children",
    "labelField": "name"
  },
  "viewModes": ["table", "tree"]
}
```

Nothing more is fetched when a branch opens: every branch is in the answer. The table lists the same rows flat, each parent before its children, and the count line counts them all. `labelField` names the row field a node shows (the row's `name` or `title` by default). Choosing a row is a row click, as in the table, the arrow keys open and close branches, and the open branches stay open while the page stays loaded.

## Board and date axis: two more ways to look at the same list

`viewMode` accepts `board` and `dateAxis` beside `table`, `cards`, `list` and
`map`. Each needs its own config block, and each segment appears only when the
mode can actually work: a board needs a `statusField`, a date axis needs both
dates. A segment that opens a view saying it cannot be one is worse than no
segment, because the reader has to click it to find out.

```json
{
  "viewModes": ["table", "board", "dateAxis"],
  "board": {
    "statusField": "status",
    "cardFields": ["title", "assignee"],
    "swimlaneField": "assignee"
  },
  "dateAxis": {
    "startField": "startDate",
    "endField": "deadline",
    "laneField": "assignee",
    "labelField": "title"
  }
}
```

**The board never writes the status field.** A move goes through
`runTransition`, the host's own transition, so a board can never move a case
past a rule the case page enforces. With no `runTransition` the board is
read-only rather than broken. A move emits `board-move` and refreshes the list,
because a transition may have changed more than the status and a board that
only moved the card would disagree with the table beside it.

**A board shows every matching row.** A page that fetches its own list asks
for 500 rows in board view instead of the table's page, and gives the table its
page size back when the reader leaves the board. When more rows match, the
footer reads "Showing 500 of 612" with a "Load more" button that adds the next
batch after the rows already on the board. A host-fed board still gets
`page-changed` and pages as before.

**A filter set on one mode does not follow you to another.** The two views are
asked different questions: a board is "show me the work in flight", a table is
"find me this case". Carrying the board's filter into the table is how somebody
searches for a case they know exists and is told there are no results; carrying
a table filter into a board silently empties three columns, and an empty column
reads as "no work here" rather than "you are not being shown it". The saved
view's own criteria *do* follow: the view is the question, the mode is how you
look at the answer.

**What the manifest cannot check.** A `statusField` naming a field with no enum
and no lifecycle cannot be refused at validation time, because the stages live
in the register schema and the manifest does not contain it. `CnBoardView` says
so on screen instead of drawing empty columns.

### Declared columns

An enum often holds more values than a board should draw. `states` on `board`
(for the `statusField`) or on a `columnFields` entry (for that field) names the
columns in order, instead of every enum or lifecycle value (since manifest
schema 2.149.0):

```json
"board": {
  "statusField": "status",
  "states": [
    "new",
    "in_progress",
    "awaiting_customer",
    { "key": "completed", "label": "Finished" },
    { "key": "converted", "closed": true },
    { "key": "resolved", "hidden": true }
  ]
}
```

An entry is a value or `{ key, label?, color?, hidden?, closed? }`. `hidden`
draws no column, so its cards land in "Elsewhere"; `closed` starts the column
folded; `label` is an i18n key. A column field with a `source` or `kind: values`
ignores `states`.

### A column that counts related objects per row

A column with `countFrom` (`{ register, schema, filter }`) shows, for each visible row, how many objects of that list point at the row. `@row.<field>` in the filter is the row's own field (`@row.id`, `@row.@self.id`). The count shows as a pill, and a row with none shows "None" (translated: "Geen"). Only the visible page is counted, in one batch request; a row whose token has no value is not counted. A consumer `#column-<key>` slot for the same column wins.

```json
{ "key": "openCases", "label": "Lopende zaken",
  "countFrom": { "register": "zaken", "schema": "case", "filter": { "requester": "@row.id", "status[ne]": "closed" } } }
```

### Columns from a referenced field

A case's `status` is often not an enum. It is a reference to a statusType row,
and every case type has its own rows. `columnFields` lets the board take its
columns from those rows (since manifest schema 2.97.0):

```json
"board": {
  "statusField": "status",
  "wrap": true,
  "columnLimit": 3,
  "columnSwitchLabel": "Kolommen",
  "hint": "Een kolom per waarde van de eigenschap. Sleep een kaart om de status te wijzigen.",
  "moveHandler": "caseStatusMove",
  "moveTargetsHandler": "caseStatusTargets",
  "narrow": {
    "field": "caseType",
    "label": "Zaaktype",
    "allLabel": "Alle zaaktypen",
    "source": { "schema": "caseType", "labelField": "title" }
  },
  "columnFields": [
    {
      "field": "status",
      "label": "status",
      "source": {
        "schema": "statusType",
        "labelField": "name",
        "orderField": "order",
        "colorField": "colour",
        "mergeBy": "name",
        "capacityField": "capacity",
        "neutralColor": "grey",
        "colorMap": { "orange": "var(--nl-color-orange, #e17000)", "grey-light": "var(--nl-color-grey-light, #f0f0f0)" },
        "filter": { "isFinal": false },
        "narrowBy": { "field": "caseType", "rowField": "caseType" }
      }
    },
    { "field": "caseType", "label": "type", "source": { "schema": "caseType", "labelField": "title" }, "readOnly": true },
    { "field": "assignee", "label": "behandelaar", "kind": "values", "emptyLabel": "Niemand" }
  ]
}
```

- **The columns are the referenced rows.** The page fetches them once per field
  (`source.register` and `source.schema`, by default the page's register and the
  property's `$ref`). An empty stage is still a column to drop a card into.
- **`orderField`** orders them. **`mergeBy`** makes one column of rows with the
  same name, so "In behandeling" of every case type is one column.
- **`capacityField`** names the referenced row's limit. The header reads
  "count / capacity" and is drawn full at the limit, and a move into a full
  column is refused with "In behandeling is full: 4 of 4." before anything is
  written (the server still guards). A merged column shows no limit, since each
  row has its own, but a move into the row that is full is still refused.
- **`neutralColor`** names the colour a row holds when nobody chose one (a
  schema that stores "grey" by default). A merged column then takes the first
  row colour that is not this one, so a grey row listed first no longer draws
  "In behandeling" grey when another case type made it orange. Every row grey,
  the column is grey. Colours are compared as written: "Grey" is not "grey",
  and a hex value is not a name. Unset, a merged column takes its first row's
  colour (since manifest schema 2.101.0).
- **`colorMap`** maps a stored row colour to the CSS colour its column is drawn
  in, so a palette name such as "orange" or "grey-light" draws a theme token
  rather than the browser's own orange, or no dot at all. It applies after the
  merge, so `neutralColor` still compares the stored names. A colour it does
  not map draws as before (since manifest schema 2.102.0).
- **`narrowBy`** links a referenced row to its parent. While the page filters on
  `narrowBy.rowField` with one value, the columns are that parent's rows only.
- **`narrow`** draws that filter as a select after the search ("Zaaktype:"). It
  sets the page filter, so the cards and the active filter chips follow.
- **Two or more `columnFields`** draw a "Columns:" switch after the search. The
  entry on `statusField` is the default.
- **`itemsPath`** takes the columns from a LIST on each referenced row instead
  of the rows themselves: a lead's `stage` is a name in its pipeline's
  `stages`. Each item is keyed by `keyField` (default `name`), the value a card
  stores and a drop writes, and linked to its row under `_parent`, so
  `narrowBy: { "field": "_parent", "rowField": "pipeline" }` with a `narrow`
  select on `pipeline` shows the chosen pipeline's stages:

  ```json
  "board": {
    "statusField": "stage",
    "narrow": { "field": "pipeline", "label": "Pipeline", "source": { "schema": "pipeline", "labelField": "title" } },
    "columnFields": [{ "field": "stage", "source": { "schema": "pipeline", "itemsPath": "stages", "keyField": "name", "orderField": "order", "colorField": "color", "closedField": "isClosed", "narrowBy": { "field": "_parent", "rowField": "pipeline" } } }],
    "sumField": "value"
  }
  ```
- **`closedField`** names the referenced row's (or item's) flag for a closed
  stage, a won or lost deal: its column starts collapsed, showing its count and
  a "Show N more" button, and still takes a drop.
- **`kind: "values"`** is for a field that references no schema, such as a
  Nextcloud user id. Its columns are the values present on the rows, then one
  column for no value.
- **`hint`** is one sentence after the controls, in the secondary colour.
- **`card.formatters`** shows a card field through a formatter from the app's
  `cnFormatters` registry, the one a table column names in `formatter`:
  `{ "caseType": "caseTypeName" }` makes the pill read "Woo-verzoek".
- **`wrap`** puts the columns on more rows instead of one row that scrolls.

**A drop writes the reference.** On a merged column the page writes the row of
the card's own parent; a column the parent has no row for refuses the drop. With
`moveHandler` (a name in the app's registry) the handler makes the move. It gets
`{ card, toKey, field, value, target }` and returns a promise; a rejection shows
its message as the refusal. That is how a case status goes through the app's
transition. Without a handler the field is written with a PATCH. `readOnly: true`
gives no move at all. A board without `columnFields` keeps reading the schema
and the `runTransition` prop, as before.

**`onDrop`** sends an endpoint call instead of the PATCH, on the board (for
`statusField`) or on one column field. The card moves only when the server
agrees; a refused call puts it back and shows the server's message. `@row.<field>`
is a field of the card, `@column` the value the target column stands for (the
referenced id on a reference column) and `@columnKey` the column's key; they
resolve in `url` and anywhere in `payload`. A `moveHandler` still wins.
With `dialog: { title, confirmLabel, schema }` the drop opens that form
first and sends its answers along in the body; closing the form puts the card
back without a call.

```json
"board": {
  "statusField": "stage",
  "onDrop": {
    "type": "api-call",
    "url": "/apps/pipelinq/api/leads/@row.id/move",
    "payload": { "to": "@column" }
  }
}
```

**`sort`** orders the cards inside every column and swimlane: one
`{ "field": "due", "order": "asc" }` key, or a list of them (`levels` ranks a
field such as a priority). Without it the cards keep the list's order.

**`moveTargetsHandler`** answers where one card may go: it gets
`{ card, field }` and returns the referenced ids the card can reach. The board
fades the other columns during a drag, marks them "not allowed" in the card
menu, and refuses a drop on them. An entry can also be an object
`{ key, allowed, reason }` (key: the referenced id). With `allowed: false` the
column is offered but blocked: the card menu shows it disabled with the reason
under its name, during a drag the column shows the reason under its header, and
a drop there is refused with the reason. Plain ids and objects can be mixed.

**Opening the board from the menu.** An index page opens in the mode
`?_view=<mode>` names, when it offers that mode, and follows the address when it
changes. The key starts with `_` like `_search`, so it is never read as a list
filter. A menu entry with `"query": { "_view": "board" }` opens the list as its
board, without a second index page on the same schema.

With `selectable` the board's cards carry a checkbox, so the bulk band works on
the board as on the table. The column switch emits `board-column-field-change`
with the field name.

## Rows in sections by a field

`config.rowGroups` splits the table into sections by one field of the rows. Each
section opens with a head row: the title, description and a meta line of the
record that describes the group. The records come from `groups` (inline) or one
GET of `source.url`, any Nextcloud path, so an app endpoint can describe groups
that are not OpenRegister objects.

```json
{
  "rowGroups": {
    "field": "package",
    "source": { "url": "/apps/dossiq/api/packages", "path": "results" },
    "descriptionField": "summary",
    "metaTemplate": "{count} zaaktypen · versie {version}",
    "ungroupedTitle": "Eigen zaaktypen"
  }
}
```

Sections follow the order of the records, then groups no record describes
(titled by their raw value), and the rows without a value come last under
`ungroupedTitle`. A failed read of `source.url` leaves the heads on the raw
values. The table stays one `<tbody>`, so columns line up across sections.
Grouping is off while `reorderable` is on.

In the card view `rowGroups` draws one grid of cards per section under a heading
with the group's title and its row count, and the rows without a value last under
`ungroupedTitle` (default "No group"). The card view reads the group records from
`groups` only; `source.url` is read by the table.

## Child rows under their parent

`config.parentField` names the row field that holds a row's parent (a dot-path;
a resolved reference is read at its `id`). The table then shows each child
directly under its parent, indented by its depth, and a parent has a toggle
that folds its children away and back.

```json
{
  "parentField": "parent",
  "rowGroups": { "field": "portfolio", "ungroupedTitle": "No portfolio" }
}
```

A child appears once. A parent that is not among the rows (filtered out by a
quick filter or the search) leaves its children as top rows, so filtering never
hides a match. With `rowGroups` the nesting stays inside each section, and a
section's count still counts every row of the section, folded or not. Nesting
is off while `reorderable` is on. The toggle carries `aria-expanded` and a
label, and a click on it neither selects nor opens the row.

## Work queues: computed columns, date buckets and a shared order

A work queue is manifest config. A column with `compute` shows a value derived
from the row (here the days since a task was opened), `dateBuckets` puts the
rows under Overdue, This week and Later by their due date. On a list without
buckets, `rankField` saves a row moved up or down on the records themselves, so
everyone sees the same order. On the detail page, a related widget with
`inlineCreate` adds a task linked to the project without leaving the page.

```json
{
  "id": "tasks",
  "route": "/tasks",
  "type": "index",
  "title": "Tasks",
  "config": {
    "register": "planninq",
    "schema": "task",
    "columns": [
      "title",
      { "key": "age", "label": "Open for", "compute": { "kind": "duration", "from": "created", "unit": "days" } }
    ],
    "dateBuckets": {
      "field": "dueDate",
      "buckets": [
        { "key": "overdue", "label": "Overdue", "before": 0 },
        { "key": "week", "label": "This week", "before": 7 },
        { "key": "later", "label": "Later" }
      ],
      "noDateLabel": "No due date"
    }
  }
}
```

```json
{
  "id": "project-tasks",
  "widgetKey": "related",
  "props": {
    "content": {
      "inlineCreate": {
        "register": "planninq",
        "schema": "task",
        "linkField": "project",
        "fields": [{ "key": "title", "label": "Title", "required": true }]
      }
    }
  }
}
```

A quick filter can narrow on a computed column too. The stored data has no
field for it, so the chip narrows the loaded rows by the value the column
derives: `{ "label": "Open long", "computed": { "column": "age", "value": ["7", "8", "9"] } }`,
or one value as a string. A band column (`"kind": "band"`) makes the clearest
chips, such as High, Medium and Low.

The buckets stand down while the rows can be dragged (`rankField` or
`manualOrder`) or use `rowGroups`, and a drag order stands down while a sort is
active. `manualOrder` is the per-person alternative: it keeps an order of the person's own and never writes
it onto the records.

## A saved view opens in the view mode it was saved with

A saved view that carries a `presentation` (OpenRegister's views API stores
`{ viewType, kanban?, calendar?, gallery?, tree? }`) opens in that view mode
when the reader applies it, from its chip, its menu entry or `?savedView=` in
the address. OpenRegister's `kanban` is this page's `board`; the other names
are the same. A view without a presentation, or one saved in a mode this page
does not offer, keeps the mode the reader had. The reader can still switch
modes afterwards; that choice lasts for the visit and does not change the view.

The view's own settings come before the page's while it is applied: a calendar
view's `dateField` and `endDateField` over `config.calendar`, and a kanban
view's `groupByField` (as `statusField`) and `cardFields` over `config.board`,
and a gallery view's `coverField`, `titleField`, `cardFields` and `cardSize`
over `config.gallery`. A saved calendar, kanban or gallery view so opens even on
a page without that config block. Applying a view without a presentation, or clearing the view, brings the
page's own settings back. When that leaves the page on a board, calendar or gallery it does not offer on its
own, the page goes back to its own view mode (`viewMode`), or to the first mode it offers.

## Saved views: the tree, the labels and what a view is called

`savedViewTree` on an index page turns the flat Views dropdown into a tree.
Two hundred personal views in one flat list is the problem it solves. Absent,
the page renders exactly the dropdown it renders today.

```json
{
  "savedViewTree": {
    "enabled": true,
    "maxDepth": 3,
    "groupBy": "status",
    "landingView": { "behandelaar": "open-cases" },
    "columnsPerRole": { "behandelaar": ["id", "title", "status"] },
    "templates": [
      { "slug": "triage", "name": "Triage", "columns": ["id", "title"], "exportFields": ["id"] }
    ],
    "seeded": [
      { "slug": "open-cases", "name": "Open cases", "label": "triage", "actions": ["claim"] },
      { "slug": "open-mine", "name": "Mine", "parent": "open-cases", "inherits": ["columns", "sorting"] }
    ]
  }
}
```

**Inheritance is five parts, resolved separately** — criteria, columns,
sorting, defaultSort and exportFields. A child may narrow the criteria and keep
the parent's six columns, which an all-or-nothing rule makes impossible to
express. An absent `inherits` on a child means every part; an empty array means
none, so a view can hang under another for grouping alone. Overriding a part
and declaring nothing for it resolves to nothing, not to the parent's.

A cycle is refused naming both views. A parent the reader may not see is not an
error: the child renders at the root, resolved, and says which parts came from
a view they cannot see.

**A slug is the one name a view is called by** from a dashboard widget, an
export action or the API. An unknown slug renders an empty state naming it,
never a blank list: a blank list is indistinguishable from a query that matched
nothing. A slug is editable only while nothing cites it.

**`landingView` is where a role starts, not where it is kept.** A personal
choice always wins and Reset returns to the administered view. A role's landing
view changing mid-session applies on the next arrival: moving somebody's list
out from under them is worse than a stale default.

**`columnsPerRole` narrows `index-columns-per-scope`, never widens it.** A role
naming a column the scope does not offer gets nothing extra; a per-role list
that could add one would be a second, quieter way to put a field on screen that
the scope deliberately left off.

**`groupBy` counts the rows the list holds.** On a paged list that is a count
of the page, and the surface says so rather than showing a page count as
though it were the total.

**A view's `actions` intersect with what the reader may run** and are never
added to. A view is a thing any user can create, so a view that could add an
action would let any user grant themselves one by saving a view.

## Split view

A page declaring `splitView` opens a row beside the list rather than instead of it. The list keeps its scroll position, its selection and its loaded page, because it is hidden rather than unmounted. A handler at row 180 of 400 opens a case, closes it, and is still at row 180.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `splitView` | Object | `{}` | `{ enabled, breakpoint, paneWidth }`. Without `enabled` the page renders exactly as it does today. |
| `splitId` | String | `''` | The record the pane shows, taken from the split address. Empty closes the pane. |
| `splitCloseRoute` | String | `''` | Route name the pane's close button returns to. Defaults to the page the route names. |
| `splitCloseButton` | Boolean | `true` | Whether the pane draws its own close button, at the top of the pane on the inline end. Set false only when the `#split-pane` slot draws one from the slot's `close`. |
| `splitCloseLabel` | String | `''` | Accessible name and tooltip for that button. Defaults to `Close`. |
| `manualOrder` | Boolean | `false` | Lets this person drag the rows into an order of their own, held per user and per list. |
| `rankField` | String | `''` | Field on each record that holds its rank. The rows are ordered by it (ascending) while no sort is chosen, no filter or search hides rows and the whole list fits on one page (a longer list shows the hint, because a rank cannot be placed between rows that are not loaded). A person drags a row to a new place; the moved record's rank is written so it sorts between its new neighbours and only records whose rank changed are saved. A long ranked list is ordered by the server: the self-fetch asks OpenRegister to order by the rank field (ascending) while no sort is chosen, so the rows follow the rank across pages, and a chosen sort is sent instead. A refused save puts the rows back and shows the error. When a sort or filter is active a hint says to sort by rank to reorder. Emits `rank-change` with `{ id, ranks }` after a saved move. Needs `store` and `objectType`. |
| `manualOrderId` | String | `''` | Stable id the order is held under. Defaults to the object type or the schema. |
| `personalColumns` | Boolean | `true` | Lets this person order and pin the table columns from the sidebar's Columns tab, and keeps the visible columns, their order and the pinned count per user and per list in their Nextcloud preferences (`columns.<list id>`; the list id is `manualOrderId`, else the page id). `false` keeps show and hide only, stored nowhere. |
| `copy` | Object | `null` | Copy settings from `config.copy`. `include` lists the link kinds a copy may take along (`relationRows`, `incoming`, `files`); the copy dialogs then list them, ticked, and the copy is one request to OpenRegister's copy endpoint. Without it a copy carries the fields only. `overrides` gives every copy field values over the source's, such as `{ "publicationDate": null }` so a copy is not published with its source; the new name still wins on the name field. |

Declare it on the manifest page and build the routes with [`buildManifestRoutes`](../utilities/build-manifest-routes.md), which emits the second route the pane needs:

```json
{
  "id": "Cases",
  "route": "/cases",
  "type": "index",
  "title": "Cases",
  "splitView": { "enabled": true, "breakpoint": 900 },
  "manualOrder": true
}
```

```js
const router = createRouter({
  history: createWebHashHistory(),
  routes: buildManifestRoutes(manifest, { component: CnPageRenderer, props: { manifest } }),
})
```

`CnPageRenderer` then mounts the same detail component the full route mounts into the `#split-pane` slot. Mounting your own is a second detail implementation, and it will drift from the full page within a month.

Below `breakpoint` the same address renders the record on its own, so a link sent from a laptop opens on a phone rather than as a narrow column. It falls back to the record, never to the list: answering a colleague's link with a list is the one thing the sender did not mean.

| Slot | Bindings | Description |
|------|----------|-------------|
| `split-pane` | `id`, `layout`, `close`, `saved` | The open record. `layout` is `split` or `detail`. Call `saved(record)` after a save and the row updates in place, with no refetch and no scroll reset. |

| Event | Payload | Description |
|-------|---------|-------------|
| `split-close` | | The pane was closed. |
| `split-saved` | `object` | A record saved in the pane was written onto its row. |
| `manual-order-change` | `Array<string>` | This person reordered the list. Payload is the row ids in their order. |
| `cell-edit` | `{ id, key, value }` | An `inlineEdit` cell was saved on its record. The list reloads after it. |

A manual order is stored against the person and the list, never onto the records, so two people ordering one shared list do not fight and an export carries no ordering field. The order stands down while a sort is active, because a sort the person just chose is them asking for a different order.

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `bulk-edit-done` | the finished job | A built-in Change a field or Run a step job ran to its end; the list re-reads and the selection empties |
| `add` | — | Add button clicked (backward compat) |
| `create` | `formData` | Form dialog create confirmed. When store integration is active, payload is the saved object returned by the store. |
| `edit` | `formData` | Form dialog edit confirmed. When store integration is active, payload is the saved object returned by the store. |
| `edit-open` | `row` | Emitted **instead of** opening the edit modal when `editOpensDetail` is set. The host navigates to the record's detail page, where the whole record — not just its scalar fields — can be edited. `CnPageRenderer` binds this to the same navigation as `@view`, which is why `editOpensDetail` is opt-in: derived, it made Edit indistinguishable from opening the row. |
| `delete` | `id` | Single delete confirmed |
| `copy` | `\{ id, newName \}` | Single copy confirmed |
| `mass-delete` | `ids[]` | Mass delete confirmed |
| `mass-copy` | `\{ ids, pattern \}` | Mass copy confirmed |
| `mass-export` | `\{ ids, format \}` | Mass export confirmed |
| `mass-import` | `importData` | Mass import confirmed |
| `refresh` | — | Refresh button clicked |
| `row-aux-click` | `(row, event)` | A row or card middle-clicked, under the same conditions as `row-click`. The second argument is the native auxclick event; pass it to [`openRowTarget`](../utilities/open-row-target.md) to open the row in a new tab. A middle click never reaches `row-click`, so a `row-click` listener that navigates keeps the current tab. On a named `entitySource` page the library opens the row in a new tab itself. |
| `row-click` | `(row, event)` | Row, card, **or map marker** clicked. The second argument is the native click event (absent for a map marker or keyboard shortcut); pass it to [`openRowTarget`](../utilities/open-row-target.md) so a ctrl/cmd/shift click opens the row in a new tab. A middle click emits `row-aux-click` instead. On a named `entitySource` page the library navigates itself the same way (`rowRoute`, then the source's `rowTarget`/`openRow`/`detailRoute`). **Only fires when `selectable` is `false`** — when `selectable` is `true`, a deliberate click anywhere on a row/card toggles its selection (emitting `select`) instead — a text-selection drag is not treated as a click. In the [map view mode](#map-view-mode) a marker click resolves back to its source row and emits the identical payload, so detail-page navigation is uniform across table, cards, and map. Conceptually distinct from `view`; for click-to-open in a selectable list, use the built-in View action (`@view`). |
| `view` | `row` | Built-in View row action triggered. Conceptually "open the detail view of this row". For a non-selectable list bind alongside `row-click` (same handler) for click-to-view; for a **selectable** list, plain clicks toggle selection, so use `@view` (the eye action) as the open-detail affordance. |
| `sort` | `\{ key, order \}` | Sort changed. Cycles through `asc → desc → null` (disabled). When cleared, both `key` and `order` are `null`. |
| `page-changed` | `pageNum` | Pagination page changed |
| `page-size-changed` | `size` | Page size changed. In self-fetch mode the list has already refetched page 1 at the new size. |
| `select` | `ids[]` | Selection changed |
| `action` | `\{ action, row, id?, builtin? \}` | A row action was chosen from a row's menu, its right-click menu or the keyboard primary action. `action` is the label, `id` the action's id when it has one, and `builtin: true` marks a built-in View / Edit / Copy / Delete. |
| `search` | `term` | Search input changed in the embedded sidebar (only emitted when `sidebar.enabled`). |
| `content-search` | `boolean` | The "Also search inside files" switch changed (needs `searchInFiles`). Consumer-managed pages use it to add `_content_search` to their own query; self-fetch pages handle it themselves. |
| `columns-change` | `keys[]` | Visible columns changed in the embedded sidebar (only emitted when `sidebar.enabled`). |
| `filter-change` | `\{ key, values \}` | Facet filter changed in the embedded sidebar (only emitted when `sidebar.enabled`). |
| `quick-filter-change` | `index` | Zero-based active tab index changed (only emitted when `quickFilters` is set). The fetch is automatically triggered — listen for observability / analytics. |
| `apply-view` | `view` | A saved view was applied via the Views dropdown (only emitted when `allowSavedViews`). The route query has already been replaced with the view's stored state — listen for observability / analytics. |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `#below-header` | — | Content rendered between the page header and the actions bar (e.g. status banners, alerts) |
| `#mass-actions` | `\{ count, selectedIds \}` | Extra mass action buttons |
| `#action-items` | — | Extra action bar buttons |
| `#header-actions` | — | Extra header buttons |
| `#delete-dialog` | `\{ item, close \}` | Replace single-item delete dialog |
| `#copy-dialog` | `\{ item, close \}` | Replace single-item copy dialog |
| `#form-dialog` | `\{ show, item, schema, confirm, close \}` | Replace create/edit dialog (any variant). Use `show` as a `v-if` guard so the dialog unmounts after `close`; otherwise an always-mounted override re-opens when its internal close animation finishes. Call `await confirm(object)` to save — see [Replacing the form dialog](#replacing-the-form-dialog). |
| `#form-fields` | `\{ fields, formData, errors, updateField \}` | Form content override (CnFormDialog only; ignored when `useAdvancedFormDialog` is true) |
| `#field-\{key\}-option` | *option object properties* | Custom dropdown option rendering for a select field (forwarded to NcSelect `#option`) |
| `#field-\{key\}-selected-option` | *option object properties* | Custom selected option display for a select field (forwarded to NcSelect `#selected-option`) |
| `#import-fields` | `\{ file \}` | Extra import dialog fields |
| `#empty` | — | Custom empty state |
| `#card` | `\{ object, selected \}` | Custom card template (cards view) |
| `#row-actions` | `\{ row \}` | Custom row actions |
| `#column-\{key\}` | `\{ row, value \}` | Custom cell renderer per column |

## Public Methods

| Method | Description |
|--------|-------------|
| `setFormResult(result)` | Set the terminal form dialog result (`\{ success?, error? \}`) — switches to the result phase, replacing the form |
| `setFormValidationErrors(fieldErrors, message?)` | Show a validation error while keeping the form visible (so the user can fix the data). Use for 400/422; store integration calls this automatically for `isValidation` errors |
| `setSingleDeleteResult(result)` | Set delete dialog result |
| `setSingleCopyResult(result)` | Set copy dialog result |
| `setMassDeleteResult(result)` | Set mass delete result |
| `setMassCopyResult(result)` | Set mass copy result |
| `setExportResult(result)` | Set export dialog result |
| `setImportResult(result)` | Set import dialog result |
| `openFormDialog(item)` | Programmatically open form (null = create) |

## Usage

```vue
<template>
  <CnIndexPage
    :title="schema?.title || 'Contacts'"
    :schema="schema"
    :objects="objects"
    :pagination="pagination"
    :loading="loading"
    @row-click="onRowClick"
    @create="onCreate"
    @edit="onEdit"
    @delete="onDelete"
    @refresh="onRefresh"
    @page-changed="onPageChanged"
    @sort="onSort">
    <!-- Custom status column rendering -->
    <template #column-status="{ row, value }">
      <CnStatusBadge :label="value" :colorMap="statusColors" />
    </template>
  </CnIndexPage>
</template>
```

### Using the advanced form dialog

Set `use-advanced-form-dialog` to use [CnAdvancedFormDialog](./cn-advanced-form-dialog.md) for Add/Edit (properties table, JSON tab, optional metadata). The same `@create` and `@edit` events and `setFormResult()` apply.

```vue
<CnIndexPage
  title="Items"
  :schema="schema"
  :objects="items"
  :pagination="pagination"
  :loading="loading"
  use-advanced-form-dialog
  @create="onCreate"
  @edit="onEdit"
  @refresh="fetchItems"
/>
```

### Replacing the form dialog

The `#form-dialog` slot swaps the whole dialog out — use it when the replacement needs
control the built-in dialog cannot give it (a wider `size`, a multi-pane layout, its own
footer). Reach for `#form-fields` first if you only need different fields inside the
standard dialog.

**Save through the scope's `confirm`, not your own store call.** `confirm(object)` runs the
page's normal save path — `createOverride` / the `store` prop / the self-fetch store,
whichever applies — then emits `@create` or `@edit` **and refreshes the list** (the
self-fetch and `createOverride` paths refresh automatically; with the `store` prop, list
refresh is driven by your own `@create`/`@edit` handler, same as it always has been). A
replacement dialog that persists on its own instead bypasses all of that: the row will not
appear until the user reloads, because the built-in refresh never runs. (Live
`or-collection-*` updates do cover this eventually, but only where server push is actually
delivered, so do not rely on them.) Saving through `confirm` also keeps writes in the same
store the list reads from, rather than a second cache of the same objects.

A write that cannot go through `confirm`, such as an app modal that uploads files, can call
[`dispatchObjectsChanged({ register, schema })`](../utilities/dispatch-objects-changed.md)
instead. Every mounted index page for that register and schema then refreshes its list.

`confirm` is async — await it, then `close()`:

```vue
<CnIndexPage title="Mappings" register="openconnector" schema="mapping">
  <template #form-dialog="{ show, item, confirm, close }">
    <MyWideDialog
      v-if="show"
      :item="item"
      @save="async (draft) => { await confirm({ ...item, ...draft }); close() }"
      @cancel="close" />
  </template>
</CnIndexPage>
```

An object carrying no id creates; otherwise it updates, so spread the incoming `item` under
your edits to preserve fields the replacement dialog does not touch. Result-phase helpers
(`setFormResult`, `setFormValidationErrors`) target the built-in dialog's `ref` and become
no-ops once it is replaced — surface success and failure in your own dialog.

### Store integration

Set `store` and `objectType` to have the form dialog save directly to the store. The object type must be registered in the store (via `registerObjectType()`) before passing the store here. On save, `store.saveObject(objectType, formData)` is called; on success the result phase is shown and `@create` / `@edit` are emitted with the saved object. On a **validation error** (`isValidation`, i.e. 400/422) the form stays open with the server message shown above the fields so the user can correct the data; other failures show a terminal error result.

```vue
<CnIndexPage
  title="Clients"
  :schema="schema"
  :objects="clients"
  :pagination="pagination"
  :loading="loading"
  :store="objectStore"
  object-type="register-schema"
  @refresh="fetchClients"
/>
```

No `@create` / `@edit` handlers or `setFormResult()` calls are needed when store integration is active. You can still listen to `@create` / `@edit` for side effects (e.g. refreshing the list) — the payload will be the object returned by the store.

### Saving through the app's endpoint (`saveEndpoint`)

Some records are saved through an app endpoint that validates or checks more
than the object API does (pipelinq's segments: `POST` / `PATCH /api/segments`
validate the rule tree and check the privilege). Declare it on the page and
the built-in form saves there, for create and edit alike:

```json
"config": {
  "register": "pipelinq",
  "schema": "segment",
  "saveEndpoint": {
    "create": "/apps/pipelinq/api/segments",
    "update": "/apps/pipelinq/api/segments/{id}",
    "fields": ["name", "description", "entityType", "rules"],
    "errorField": "rules"
  }
}
```

The answer of a successful save is the `create` / `edit` payload and the list
refreshes. A `400` or `422` keeps the dialog open: `{ "errors": { "name": "…" } }`
marks those fields, a bare `{ "error": "…" }` shows on `errorField` (or above
the form without it). Other refusals (403, 500) end the save with the body's
`error`.

A list over the app's own endpoint has no OpenRegister schema to draw the form
from. Declare the fields in `form.fields` and the same form shows them:

```json
"config": {
  "entitySource": "endpoint",
  "sourceConfig": {
    "url": "/apps/filinq/api/dictionary",
    "deleteEndpoint": "/apps/filinq/api/dictionary/{id}"
  },
  "form": {
    "fields": [
      { "key": "term", "label": "Term", "required": true },
      { "key": "replacement", "label": "Replacement" }
    ]
  },
  "saveEndpoint": {
    "create": "/apps/filinq/api/dictionary",
    "update": "/apps/filinq/api/dictionary/{id}"
  }
}
```

A `form.fields` entry can read its choices from a source with `optionsFrom`
(`{ register, schema, valueField?, labelField? }` or `{ url, responsePath? }`,
as in [CnFormDialog](./cn-form-dialog.md#options-from-a-source-optionsfrom)): it
draws a select over them, and a multiselect when the field has `"type": "array"`:

```json
{ "key": "bases", "label": "Legal bases", "type": "array",
  "optionsFrom": { "register": "filinq", "schema": "base", "valueField": "@self.slug", "labelField": "name" } }
```

`sourceConfig.deleteEndpoint` adds the row Delete action: after the shared
confirm dialog the row is DELETEd at that url, with `{id}` for the row's `id`
(or `uuid`). Without it an endpoint list draws no Delete action.

## Per-schema create-override hook

Some schemas can't be persisted by a plain `saveObject` straight to OpenRegister — they have a server-side prerequisite that must run first. The canonical example: a `client` whose required `contactsUid` is a foreign key to a Nextcloud addressbook contact. The generic create flow would POST without that FK and get a `400`. The app already has a contact-aware endpoint (`POST /api/contacts-sync/create`) that resolves/creates the contact and saves with the FK filled in — but the **generic** "Add" button on the list went straight through `saveObject`.

`createOverride` closes that gap. Pass an async function; on a **create** (not edit), the built-in form dialog calls it instead of `saveObject`. The override owns persistence and returns the created object:

```vue
<CnIndexPage
  title="Clients"
  :schema="clientSchema"
  :store="objectStore"
  object-type="crm-client"
  :create-override="createClientContactAware"
  @refresh="fetchClients"
/>
```

```js
methods: {
  // Route generic client creates through the contact-aware endpoint that
  // fills the required contactsUid (FK to a NC addressbook contact) before
  // saving to OpenRegister. Other schemas can branch on ctx.objectType.
  async createClientContactAware(formData, ctx) {
    const created = await contactSyncApi.create(formData) // POST /api/contacts-sync/create
    return created // truthy => @create emitted + dialog success; falsy => failure
  },
}
```

Rules:
- **Create-only.** Edits always fall through to the normal store / self-store path; the override is never called for an edit.
- **Return the created object** (truthy) on success; return a falsy value to signal failure (terminal error shown). **Throw** to surface `err.message` in the dialog.
- `ctx` is `{ register, schema, objectType, effectiveSchema }` so one handler can branch per schema.
- When the prop is absent, create behaviour is **unchanged** — no regression for existing consumers.

### Custom item names in dialogs

When items don't have a simple name field (like audit trails that only have an ID), use `nameFormatter` to control how items are displayed in delete and copy dialogs:

```vue
<CnIndexPage
  title="Audit Trails"
  :objects="auditTrails"
  :columns="columns"
  :pagination="pagination"
  :name-formatter="(item) => t('openregister', 'Audit Trail #{id}', { id: item.id })"
  @delete="onDelete"
  @refresh="onRefresh" />
```

This formatter is passed through to `CnDeleteDialog`, `CnMassDeleteDialog`, `CnCopyDialog`, and `CnMassCopyDialog`. It takes precedence over `massActionNameField`.

### Read-only listing

Set `:show-add="false"` to hide the Add button. Combine with disabled row actions and mass actions for a fully read-only page.

```vue
<CnIndexPage
  title="Entities"
  :objects="entities"
  :columns="columns"
  :pagination="pagination"
  :loading="loading"
  :show-add="false"
  :selectable="false"
  :show-edit-action="false"
  :show-copy-action="false"
  :show-delete-action="false"
  :show-form-dialog="false"
  :show-mass-import="false"
  :show-mass-export="false"
  :show-mass-copy="false"
  :show-mass-delete="false"
  @row-click="onRowClick"
  @refresh="onRefresh"
  @page-changed="onPageChanged" />
```

### Hiding built-in actions from a manifest

Manifest `type:'index'` pages can hide individual built-in actions without writing a wrapper component. The renderer (`CnPageRenderer.resolvedProps`) flattens `config.actionToggles.*` into the matching `show*` / `selectable` props before mounting `CnIndexPage`. Explicit `config.<key>` wins over `config.actionToggles.<key>` (precedence mirrors the existing `config.readOnly` shortcut).

```json
{
  "id": "Catalogs",
  "route": "/catalogi",
  "type": "index",
  "title": "Catalogs",
  "config": {
    "register": "opencatalogi",
    "schema": "catalog",
    "actionToggles": {
      "showEditAction": false,
      "showCopyAction": false,
      "showDeleteAction": false,
      "showMassImport": false,
      "showMassExport": false,
      "showMassCopy": false,
      "showMassDelete": false
    }
  }
}
```

Known keys (each maps to the matching `CnIndexPage` prop):
`showAdd`, `showFormDialog`, `showViewAction`, `showEditAction`, `showCopyAction`, `showDeleteAction`, `showMassImport`, `showMassExport`, `showMassCopy`, `showMassDelete`, `showViewToggle`, `selectable`. Unknown keys pass validation (forward-compat).

For a fully read-only page, prefer the all-or-nothing shortcut:

```json
"config": { "register": "...", "schema": "...", "readOnly": true }
```

This expands to nine `show*: false` defaults; explicit `config.showAdd: true` still re-enables a specific button.

### Placing built-in row actions

By default a row's menu lists the app actions from `actions` first and then the enabled built-ins in the order View, Edit, Copy, Delete. To put a built-in somewhere else, name it in `actions` with a placeholder string: `"builtin:view"`, `"builtin:edit"`, `"builtin:copy"` or `"builtin:delete"`. OpenCatalogi's Publications page uses this to read Edit, Copy, File list, Delete:

```json
"config": {
  "register": "publication",
  "schema": "publication",
  "actionToggles": { "showViewAction": false },
  "actions": [
    "builtin:edit",
    "builtin:copy",
    { "id": "file-list", "label": "File list", "icon": "FormatListBulleted", "handler": "openPublicationFiles" },
    "builtin:delete"
  ]
}
```

The rules:

- **A placeholder only places.** Whether a built-in renders is still decided by `actionToggles` / the `show*Action` props. A placeholder for a built-in that is turned off renders nothing. `validateManifest()` warns when the manifest itself turns that built-in off; the page stays silent, because a toggle turned off at runtime (a permission check, `readOnly`) is legitimate.
- **Unplaced built-ins are appended.** Every enabled built-in the array does not name goes after all other entries, in the default order. That is why the example turns View off: left on, View would be appended after Delete. A page without placeholders renders exactly as before.
- **An object is always an app action**, whatever its `id`. `{ "id": "edit", "label": "Open editor" }` renders beside the built-in Edit, not instead of it. In a manifest an object's `id`, when present, must be a string.
- **Each placeholder at most once.** A repeated placeholder, an unknown one such as `"builtin:archive"`, a bare string such as `"edit"`, an object whose `id` starts with `builtin:` and an object that sets a `builtin` key are all manifest schema errors. Placeholders are refused on every page type other than `index`.
- **Delete last, by convention.** Placing `"builtin:delete"` before other entries is honoured, but `validateManifest()` returns a warning (not an error) when Delete is not the last entry of the rendered order, appended built-ins included. The page logs the same warning in development builds.

A named `entitySource` may place built-ins in its own `rowActions` the same way; the manifest's `actions`, when declared, still wins over the source's.

**What placement changes.** The order of the actions menu, and therefore the keyboard primary action (`p` with `listShortcuts`), which runs the first entry the menu shows and enables (a hidden or disabled entry is skipped): in the example it becomes Edit instead of File list. It does not change which entries show as inline icons: `CnRowActions` collapses into the overflow menu above three entries and renders an entry inline only when it is the only one. A future `inline` setting would show the first entries as icons, so placement would then decide those too.

**Testids and the `action` event.** A built-in's `data-testid` is `cn-action-item-<id>` (`cn-action-item-edit`, and so on) in every locale; an app action keeps the slug of its label. The `action` event payload keeps `action` as the label and adds the action's `id`, plus `builtin: true` for a built-in, so an app action with `id: "edit"` and the built-in Edit stay distinguishable. A row's availability block (`rowActionField`, default `@self.actions`) matches a built-in by its id, never by its label, and also by the OpenRegister permission verb that governs it: `read` permits View and Copy, `update` permits Edit, `delete` permits Delete. A built-in shows when the block allows either; a block allowing neither hides it. An app action sharing a built-in id matches by its id only. A verb refused with a reason hands that reason to the built-in through `rowActionRefusal(row, action)`, unless its own id allows it, and a reason on the built-in's own id wins over the verb's. `rowActionRefusal` maps the verb only when handed the built-in action itself, such as the action from the `action` event payload or `{ id: 'edit', builtin: true }`; a plain `{ id: 'edit' }` matches by its id only. `rowActionsNotDeclared(row)` does not list a verb that a declared built-in uses.

**Library version.** The placeholders ship in the manifest schema `2.50.0`. An app that adopts them MUST raise its `@conduction/nextcloud-vue` range to the release that ships them in the same change: an older library rejects the manifest, and `useAppManifest` then falls back to the unresolved bundled manifest, losing the backend manifest merge and `@resolve:` sentinel resolution on every page, not just the row order.

## Self-fetch mode

A manifest `type:"index"` page dispatches to `CnIndexPage` via `CnPageRenderer`, which spreads `pages[].config` (`register`, `schema`, `columns`, `sidebar`, `actions`, `filter`) plus `$route.params` — but **never an `objects` prop**. So when `register` **and** `schema` are both set **and** the caller did not pass `objects`, `CnIndexPage` self-fetches: it derives `objectType = '${register}-${schema}'`, registers it in the object store, and drives the whole list (collection fetch, `_search`/`_order`/`_page`/`_limit`, facet filters, schema load, sidebar wiring, the `on*` handlers) through [`useListView`](../utilities/composables/use-list-view.md) against the store provided by an ancestor `CnAppRoot`.

```json
{
  "type": "index",
  "title": "Decisions",
  "config": {
    "register": "decidesk",
    "schema": "decision",
    "sidebar": { "enabled": true }
  }
}
```

In this mode the page's rows, loading, pagination, schema, sort and search term all come from the `useListView` instance rather than from props; `@search` / `@sort` / `@page-changed` / `@filter-change` / `@refresh` route to its handlers (and still `$emit` for observers).

Form save (create/edit), **mass export**, and **mass import** are also self-handled in this mode, because the manifest path has no parent listening for `@create` / `@edit` / `@mass-export` / `@mass-import`. Confirming the export dialog downloads the register/schema's objects in the chosen format from OpenRegister's `/api/objects/{register}/{schema}/export?type=` endpoint; confirming the import dialog uploads the file to `/api/registers/{register}/import` (multipart; the schema slug is added for CSV) and refreshes the list. Both resolve their dialog with no consumer handler required. In consumer-managed mode (`objects` supplied) `@mass-export` / `@mass-import` still just emit for the parent to handle.

### A failed fetch

When the latest fetch fails (OpenRegister answers a search term it cannot parse, such as an unbalanced bracket in `verzoek (2026`, with HTTP 400), the page shows an error state ("An error occurred") where the empty state would be, instead of the rows and "Showing X of Y" counter of the previous query, which the object store keeps on a failure. The server's own message is not shown (a search refused with a position is the exception, see [A refused search](#a-refused-search)); the state instead suggests changing the search or trying again when a search term is set, and trying again later when none is. The next successful fetch, for example after the search term is corrected, brings the results back, and so does a successful [live-update](#live-updates--collection-subscription) refetch, so a transient failure does not outlast the next background fetch. Only the most recently started fetch decides whether the error state shows, judged by that request's own response, so an older response that settles late cannot turn it on or off. That holds when an older failure lands while a newer request is still in flight, and for a refresh that joins an identical request already in flight. The `#empty` slot is not used for this state, and consumer-managed mode (`objects` supplied) is unaffected.

### A refused search

OpenRegister refuses a `_search` term it cannot parse, such as an unclosed bracket or quote, with `400 { error, position, term }` rather than running it as a literal. A literal would return nothing and read as an honest empty result. When the failed fetch is such a refusal (a 400 with a term typed and a position, carried on the store's error or read from the message's "at position N"), the page shows the term with the character it stopped at marked, the server's reason, and what to do next (`searchRefusalHint`), instead of the generic error state.

```vue
<CnIndexPage register="dossiq" schema="case" search-refusal-hint="Search for a case number or plain words." />
```

### Scoping a list to a parent — `config.filter`

`config.filter` becomes the [`filter` prop](#props) and is applied to **every** fetch as a *fixed* filter (a user's facet selection for the same key cannot override it). String values of the form `"@route.<name>"` or `":<name>"` resolve against `$route.params`; everything else is passed through literally. The filter re-resolves when `$route.params` change, so a list nested under a parent route (`/forms/:id/submissions`, `/automations/:id/history`) is a fully declarative `type:"index"` page:

```json
{
  "type": "index",
  "title": "Submissions",
  "route": "/forms/:id/submissions",
  "config": {
    "register": "pipelinq",
    "schema": "intakeSubmission",
    "filter": { "intakeForm": "@route.id", "archived": false }
  }
}
```

### Live updates — collection subscription

In self-fetch mode the page also **subscribes to live collection updates** for its `or-collection-{register}-{schema}` scope (via [`useObjectSubscription`](../utilities/composables/use-object-subscription.md) and the store's [`liveUpdatesPlugin`](../store/plugins/live-updates.md)). When another user creates, updates, or deletes an object in the register/schema pair, the list refetches with its **current** params (page, sort, search, filters) — events are hints, so bursts (mass import, bulk edits) are coalesced into at most one refetch per ~750 ms window, deduped against in-flight requests. When notify_push is unavailable the transport falls back to visibility-gated polling; nothing else changes for the page.

The subscription attaches on mount and is released on unmount; the epoch guard inside `useObjectSubscription` prevents a navigation-away during the async subscribe from leaking a stale subscription.

Opt out per page with the `subscribe` prop (default `true`):

```json
{
  "type": "index",
  "title": "Archive",
  "config": { "register": "decidesk", "schema": "decision", "subscribe": false }
}
```

### Consumer-managed mode is unchanged

When the `objects` prop **is** supplied (every current consumer), nothing changes — no `useObjectStore` / `useListView` call, no `registerObjectType` / `fetchCollection`, no live-updates subscription; `objects` and the other props are used as today and `filter` has no effect. The switch is purely "did the caller pass `objects`?".

### Mixed-schema collections (`collectionUrl`)

Set `collectionUrl` to list from an endpoint that searches several register/schema pairs at once, such as an app's catalog API. The endpoint takes `_page`, `_limit`, `_search` and `_order[key]=dir`, and answers `{ results, total, page, pages }`.

In a manifest the URL can take values from the route: `:name`, `{name}` or `@route.name` name a route parameter, so `"collectionUrl": "/apps/opencatalogi/api/:catalogSlug"` on `/publications/zuiddrecht` reads `/apps/opencatalogi/api/zuiddrecht`. A change of the parameter remounts the page and the list starts at page 1; a route without the parameter reads nothing and the page shows its empty state.

```vue
<CnIndexPage
  title="Publications"
  register="19"
  schema="24"
  :collection-url="generateUrl('/apps/opencatalogi/api/{slug}', { slug })" />
```

`register` and `schema` remain the page's own pair. They drive the columns, the Add button, export and import.

A row whose `@self.register` / `@self.schema` names another pair behaves as a row of that pair:

- Edit opens the form with that pair's schema. The page's `includeFields`, `excludeFields` and `fieldOverrides` are not applied to it.
- Save, delete, mass delete and copy go to that pair's own URL. A selection kept across pages stays on each row's own pair.
- If that pair's schema can't be loaded, the form does not open and an error toast is shown.
- On a manifest page (`CnPageRenderer`), a row click opens the manifest's `type: "detail"` page for that pair, even when the index page sets `config.rowRoute`. The pair is matched on the slug or id `@self` carries; without a matching detail page the row opens where the page's own rows open.

`register` may be a slug. The page then loads the register once to match it against the rows' `@self.register` ids; passing ids skips that request.

Keep the columns to ones every pair has, such as `@self.name`, `@self.updated` and shared properties. Live updates follow the page's own pair only. Quick-filter and saved-view chips show no count in this mode: the counts can ask one pair's list endpoint, which would not match a list of several pairs. In this mode, any `dispatchObjectsChanged` signal refreshes the list.

## Reloading after a dialog acts on the rows

A dialog that posts its own request (an import, a bulk change) tells the page by firing `cn:page:refresh` on the event bus (`emit('cn:page:refresh')` from `@nextcloud/event-bus`). A page over `register` and `schema` then reads its current page of rows again, keeping its filters, sort, search and page, and stops listening when it is unmounted. A page over an `entitySource` reloads on the same channel through its source, once.

## A view of the page's own

When the built-in views do not fit, a page adds its own view of the whole filtered list with
`customViews` (manifest `pages[].config.customViews`):

```json
"customViews": [
  { "id": "diagram", "label": "Diagram", "icon": "Graph", "component": "ConnectionsDiagram" }
]
```

Each view is a segment of the view switch after the built-in ones and opens with
`?_view=<id>`. The component, looked up in the registry and then in `customComponents`,
gets the rows the other views draw, so the list's filters, search and quick filters apply:

| Prop | |
|---|---|
| `rows` | The filtered rows |
| `schema` | The page's schema |
| `loading` | Whether the list is loading |
| `rowKey` | The row id field |

It emits `rowClick` with a row to open it, as a table row click does. A view whose id is a
built-in mode, or whose component does not resolve, is left out; a page without
`customViews` is unchanged.

## Map view mode

Alongside `table` and `cards`, CnIndexPage offers an **opt-in `map` view mode** — a third view-toggle segment that plots the **current filtered rows** on a [CnMapWidget](./cn-map-widget.md). It is strictly opt-in and fully backward compatible: pages that don't configure it render exactly as before.

**Key properties of the map view:**

- **Same data, same filters.** The map plots exactly the rows the table/cards show (`displayObjects`) — there is no separate fetch path, so the sidebar facets, quick-filters, and search all narrow the markers too.
- **Geometry from object metadata.** Marker coordinates are read from each object via `mapConfig`, typically off the OpenRegister `@self` metadata block that the maps-overview leaf populates — not a bespoke per-app endpoint.
- **Navigation parity.** A marker click resolves back to its source row and emits the same `@row-click` payload as a table row-click, so detail-page navigation is identical across all three modes.
- **Graceful geometry gaps.** Rows without finite, resolvable coordinates are skipped silently; an empty set falls back to `mapConfig.center` (or a neutral world view).
- **Every matching row (`plotAll`).** By default the map plots the current page. `mapConfig.plotAll: true` loads every row that matches the filters while the map is open, up to 500 (or `plotAll: <number>`), and restores the page size when the reader leaves the map. When more rows match, a note under the map says the first N are shown and asks to narrow the filters.
- **Marker colour (`markerColor`).** `{ field, colorMap?, source?, default? }` colours each marker by a field of its row. Without `source` the value is looked up in `colorMap`. With `source: { schema, register?, colorField, filter? }` the field is a reference: the referenced row's `colorField` is the colour, or the key `colorMap` maps to a CSS colour (`"blue": "var(--nl-color-blue, #0b71ab)"`). `var()` is resolved for the SVG marker. Numbered pins (`list`) take the colour too, except the active one.
- **Count line (`count`).** `true` adds "Showing \{located\} of \{total\} located" under the map: the rows it placed against the rows that match. A string is a template with `{located}` and `{total}`, through the app's translate.

```json
"map": {
  "geoField": "geometry",
  "plotAll": true,
  "count": "Showing {located} of {total} located cases",
  "markerColor": {
    "field": "status",
    "source": { "schema": "statusType", "colorField": "colour" },
    "colorMap": { "blue": "var(--nl-color-blue, #0b71ab)", "green": "var(--nl-color-green, #39870c)" }
  }
}
```

**Opting in (manifest):**

```json
{
  "id": "Cases",
  "type": "index",
  "route": "/cases",
  "config": {
    "register": "procest",
    "schema": "case",
    "viewModes": ["table", "cards", "map"],
    "map": {
      "geoField": "@self.geo",
      "latField": "@self.geo.lat",
      "lngField": "@self.geo.lng",
      "popupField": "title"
    }
  }
}
```

`config.map` maps 1:1 onto the `mapConfig` prop. `config.viewModes` is optional — when omitted, the map segment appears automatically whenever `config.map` is non-empty. Set an explicit `viewModes` list to force or suppress it. `geoField` (a GeoJSON `Point`) takes precedence over `latField`/`lngField` when present and resolvable; all three accept dotted paths.

**Direct (non-manifest) use:**

```vue
<CnIndexPage
  :objects="cases"
  :schema="caseSchema"
  view-mode="map"
  :map-config="{ latField: 'lat', lngField: 'lng', popupField: 'title' }"
  :selectable="false"
  @row-click="openCase" />
```

## Context Menu

Right-clicking any table row opens a context menu at the cursor position. It is the same menu as that row's three-dot actions menu: CnIndexPage passes it `rowActionsFor(row)`, the same per-row list the table, list and card menus render, so it has the same entries in the same order, after the same `@self.actions` narrowing and the same `visible` / `visibleWhen` rules. Each entry carries the same key, testid and `action` payload in both menus. No app-side changes are needed.

Powered by the [`CnContextMenu`](./cn-context-menu.md) component and [`useContextMenu`](../utilities/composables/use-context-menu.md) composable. The composable handles cursor positioning via CSS custom properties; the component renders the NcActions menu.

- Each action's `disabled` state (boolean or function) is respected
- Destructive actions are styled with `--color-error`
- The menu closes on action click or outside click, cleaning up the CSS properties and data attribute
- Works out of the box for all consumer apps (OpenRegister, Keepiq, etc.)

## Filter and columns: table header vs sidebar

Faceted **filtering** and **column visibility** can live in **two** places, and you choose per page from the manifest:

| Surface | Filter | Columns | Config |
|---------|--------|---------|--------|
| **Table header** (recommended default) | `filterMenu: true` → funnel button | `columnMenu: true` → columns button | `config.filterMenu` / `config.columnMenu` |
| **Sidebar** | `sidebar.facets` | `sidebar.columnGroups` (Columns tab) | `config.sidebar.enabled: true` |

**The recommended default for an index page is the table header** — it keeps both controls one click away inside the table and frees the sidebar for the detail/object surface. Use the sidebar variant when you want a persistently-open faceting panel.

```jsonc
// Recommended index-page default — both controls in the table header,
// search inline, sidebar off so the space is reclaimed.
{
  "type": "index",
  "config": {
    "register": "petstore", "schema": "order",
    "inlineSearch": true,
    "filterMenu": true,
    "columnMenu": true,
    "sidebar": { "enabled": false }
  }
}
```

Both surfaces drive the same state — `filterMenu`/`columnMenu` toggle the same `activeFilters` / `visibleColumns` the sidebar would, and emit the same `@filter-change` / `@columns-change` events — so a page can even expose both at once if desired.

## Manifest-driven sidebar

Set the `sidebar` prop to an object to auto-mount an embedded `CnIndexSidebar`. This keeps the sidebar reachable from `manifest.json` (`pages[].config.sidebar`) without consumer apps wiring it manually.

```vue
<CnIndexPage
  title="Decisions"
  :schema="schema"
  :objects="decisions"
  :sidebar="{
    enabled: true,
    columnGroups: extraColumnGroups,
    facets: facetData,
    showMetadata: true,
    search: { searchPlaceholder: 'Find decisions...', filtersLabel: 'Refine' },
  }"
  :search-value="searchTerm"
  :visible-columns="visibleColumns"
  :active-filters="activeFilters"
  @search="onSearch"
  @columns-change="onColumnsChange"
  @filter-change="onFilterChange" />
```

| `sidebar` field | Forwarded to `CnIndexSidebar` as | Notes |
|------------------|----------------------------------|-------|
| `enabled` | (existence gate) | When `false` (or missing), the embedded sidebar is NOT mounted — the legacy slot-based pattern still works. |
| `show` | (visibility gate) | Defaults to `true`. When `false`, the embedded sidebar is suppressed even if `enabled: true`. See [show vs enabled](#show-vs-enabled) below. |
| `columnGroups` | `columnGroups` | Extra column groups beyond schema properties + Metadata. |
| `facets` | `facetData` | Live facet data `\{ fieldName: \{ values: [\{value, count\}] \} \}`. |
| `showMetadata` | `showMetadata` | Defaults to `true`. |
| `search` | (spread via `v-bind`) | Sub-fields like `searchPlaceholder`, `searchTabLabel`, `searchLabel`, `filtersLabel` map 1:1 onto matching `CnIndexSidebar` props. |

`@search`, `@columns-change`, and `@filter-change` from the embedded sidebar re-emit on `CnIndexPage`, so consumer event handling stays at the page level.

If you prefer to mount your own `CnIndexSidebar` (e.g. at the App.vue level for cross-page state), simply leave `sidebar` unset — the legacy slot-based pattern is unchanged.

### show vs enabled

`enabled` and `show` answer different questions and are intentionally
kept distinct:

- **`enabled`** — *existence gate*: does this page configure an
  embedded sidebar at all? When `false` (or unset), the auto-mount
  code path is bypassed entirely — no `<CnIndexSidebar>` is
  rendered, and the consumer's slot-based pattern stays active.
- **`show`** — *visibility gate*: should the configured sidebar be
  rendered right now? Defaults to `true`. When `false`, the sidebar
  config is preserved (so a parent watcher / feature flag can flip
  back to `true` later) but the visible surface is suppressed.

Concrete example: a consumer wants the sidebar on `wide` viewports
and hidden on `narrow` ones. Keep `enabled: true, columnGroups: [...]`
static and toggle `show` from a layout watcher — the
`columnGroups` / `facets` / `search` config is retained across
flips.

## Action handlers (manifest-actions-dispatch)

`actions[]` items declared in `pages[].config.actions` (manifest path) accept a string `handler`, and so do `bulkActions[]` and `headerActions[]`. All three resolve the name the same way: the v2 `registry` first — an entry of `kind: "handler"` exposing the function as `.handler` (or `.fn`), or a directly function-valued entry — then the deprecated `customComponents` map, which keeps an app that has not migrated working unchanged. A name that matches something registered but uncallable (a component where a function belongs) warns and falls back to emit-only; an unknown name falls back silently.

```js
// registry.js — the v2 home for a manifest-named behaviour
export default {
  claimCase: { kind: 'handler', handler: claimCase },
}
```

### A row action that opens a modal

A row action of `type: "open-modal"` opens its `target` (a registry modal, or a built-in such as `CnActionDialog`) through the app root's `cnOpenModal`, with the row as `object` and its key as `objectId`; the action's own `props` win. An entity-sourced list reads its rows again on `cn:page:refresh`, which CnActionDialog signals after it acted, so a confirmed POST on a row is configuration: the dialog posts `confirm.request`, shows the server's refusal sentence when the server refuses, and the list refreshes when it did not. Without an app root the action falls back to emitting `@action`.

```jsonc
"actions": [
  { "id": "restore", "label": "Restore", "type": "open-modal", "target": "CnActionDialog",
    "props": { "config": { "title": "Restore this record?", "reason": { "required": false },
      "confirm": { "label": "Restore", "request": { "url": "/apps/myapp/api/records/@objectId/restore" } } } } }
]
```

### A row action that calls an endpoint

A row action's `visibleWhen` may also ask an endpoint or a source, alone or inside `all` next to conditions on the row: `{ "all": [{ "endpoint": "/apps/filinq/api/extraction/fields/status", "field": "available", "op": "eq", "value": true }, { "field": "file", "op": "notEmpty" }] }`. The page asks that part once, on load and after a refresh, not once per row; the row part is still decided per row. Until the answer is in, and when the request fails, the action is hidden on every row.

A row action of `type: "api-call"` posts (or `method: "PUT"`) to its `url` for the row it was picked on: `{objectId}` is the row's key and `{field}` any row field. It toasts `successMessage` or `errorMessage` (the server's sentence when none is set) and reads the list again after a success, unless `refresh: false`. Nothing is sent while the menu is drawn. With `visibleWhen` an Enable and a Disable action can share one row:

```jsonc
"actions": [
  { "id": "enable", "label": "Enable", "type": "api-call", "url": "/apps/pipelinq/api/export/jobs/{objectId}/enable",
    "visibleWhen": { "field": "enabled", "value": false }, "successMessage": "Job enabled" },
  { "id": "disable", "label": "Disable", "type": "api-call", "url": "/apps/pipelinq/api/export/jobs/{objectId}/disable",
    "visibleWhen": { "field": "enabled", "value": true }, "successMessage": "Job disabled" }
]
```

#### Confirm, reason, preview and bulk on an `api-call`

The same options work on a row action, a header action and a bulk action:

- `confirm: true` opens the shared confirm dialog first; the call is sent only after Confirm.
- `reason: { "label": "Reason", "required": true, "field": "comment" }` adds a reason field to that dialog and sends the text in the body under `field` (default `reason`). When it is required, Confirm stays disabled while it is empty.
- `preview: { "url": "/apps/x/api/items/{objectId}/approve?dryRun=1" }` reads what the call would do (a GET with the action's body as its query string) and shows the answer in the dialog. The confirm button then says Commit (or `preview.commitLabel`), and only Commit sends the real call.
- As a bulk action, the call runs once per selected row with that row's tokens, or once with every id under `ids` when `bulk: "batch"`. One toast reports how many calls succeeded and how many failed, and the list is read again.

```jsonc
"bulkActions": [
  { "id": "reject", "label": "Reject", "type": "api-call", "url": "/apps/x/api/items/{id}/reject",
    "confirm": true, "reason": { "label": "Reason", "required": true, "field": "comment" } },
  { "id": "approve", "label": "Approve all", "type": "api-call", "url": "/apps/x/api/items/approve",
    "bulk": "batch", "confirm": true, "preview": { "url": "/apps/x/api/items/approve?dryRun=1" } }
]
```

A row action of `type: "object-action"` runs the action `action` that OpenRegister declares on the page's schema (`x-openregister-action`) for the row it was picked on, with the fixed `inputs`, and reads the list again after a success. With `actionsFrom: "openregister"` the page also adds every action whose `surfaces` include `bulk` to the selection strip; one request runs it on the whole selection.

```jsonc
"actions": [{ "id": "close", "label": "Close", "type": "object-action", "action": "close", "inputs": { "reason": "done" } }],
"actionsFrom": "openregister",
"actionsInclude": ["close", "archive"]
```

### A header action that opens a modal

A header action of `type: "open-modal"` opens its registry modal with the list's active filters as `activeFilters` (the pipeline a board is narrowed to), the action's own `props` winning on a colliding key.

### Registry-name handler

Manifest declaration:

```jsonc
{
  "id": "Queues",
  "route": "/queues",
  "type": "index",
  "title": "Queues",
  "config": {
    "register": "pipelinq",
    "schema": "queue",
    "actions": [
      { "id": "process", "label": "Process queue", "handler": "queueProcessHandler" }
    ]
  }
}
```

Registry entry (`src/registry.js`):

```js
export function queueProcessHandler({ actionId, item }) {
  // open the right modal, dispatch a store action, etc.
  store.processQueue(item.id)
}

export default {
  // …existing component entries…
  queueProcessHandler: { kind: 'handler', handler: queueProcessHandler },
}
```

When the user clicks "Process queue" on a row, CnIndexPage looks up `queueProcessHandler` in the registry, sees a function, and calls it with `{ actionId: "process", item: row }`. The page's `@action` event still fires for any external listeners.

### Reserved keywords

Three keywords short-circuit the registry lookup:

- `"navigate"` — calls `$router.push({ name: action.route, params: { id: row[rowKey], ...action.params } })`. The `route` field is required when this keyword is set. An optional `params` object holds **literal** route params merged over the default `{ id: row[rowKey] }` — so `params: { "id": "new" }` makes a "New X" action land on the detail route in create mode, and `params: { "mode": "edit" }` keeps the row id while adding an extra param. The same `params` works on `config.headerActions[]` (page-level — no row, so the literals are the whole param map). An optional `query` object is pushed as the route query, with the same `{field}` row tokens as `params` (a token the row lacks drops that key): `"query": { "object": "{id}" }` opens a logs page pre-filtered on the clicked row.
- `"emit"` — explicit no-op handler that just bubbles `@action`. Identical to leaving `handler` unset, but makes intent visible in the manifest.
- `"none"` — disables the action click entirely (no handler call, no `@action` emit).

Example:

```jsonc
{
  "actions": [
    { "id": "view", "label": "Open", "handler": "navigate", "route": "QueueDetail" },
    { "id": "z",    "label": "Z",    "handler": "emit" },
    { "id": "x",    "label": "X",    "handler": "none" }
  ],
  "headerActions": [
    { "id": "new", "label": "New resource", "handler": "navigate", "route": "ResourceDetail", "params": { "id": "new" } }
  ]
}
```

### Fallback semantics

- Missing handler name in the registry → silent fall-through to `@action`-only (no warning; preserves v1.2 manifests).
- Non-function entry in the registry (e.g. a Vue component) → console.warn + fall-through to `@action`-only.
- Function-typed `handler` (passed via the runtime prop, NOT through the manifest) keeps working unchanged — used by the built-in `view` / `edit` / `copy` / `delete` actions.

### Header actions that are links (`href`)

A `headerActions[]` entry with `visibleWhen` shows only for the readers its condition holds for: the reader's groups (`readerGroups`), an installed app (`appInstalled`), or an endpoint answer, such as the current user's rights on `/api/me`:

```json
{ "id": "duplicates", "label": "Find duplicates", "handler": "findDuplicates",
  "visibleWhen": { "endpoint": "/apps/stackiq/api/me", "field": "mayFindDuplicates", "op": "eq", "value": true } }
```

The condition is asked once when the page opens, with `@config.<key>` tokens from the app config. A header action with `disabledWhen` stays in the menu but is disabled while that condition holds, with its `disabledReason` under it (see [CnActionButtons](./cn-action-buttons.md#disabled-with-the-reason-why)). The action stays out of the menu until the answer holds, and a failed request keeps it out. The endpoint behind the action still checks access itself.

A `headerActions[]` entry that only goes somewhere carries `href` instead of `handler`. It renders as a real link (`<a href>`) in the actions bar's overflow menu, in the board header's Actions menu and as a `headerButtons[]` button naming it, so it can be middle-clicked, opened in a new tab, copied and bookmarked.

- An absolute `http(s)`, `mailto:` or `tel:` URL is used as written, and so is a protocol-relative `//host/...` URL, which leaves the instance; an instance path (a single leading `/`) goes through `generateUrl()`, so `/apps/integriq/connections` works with and without pretty URLs. A path that already names an entry point (`/index.php/`, `/remote.php/`, `/public.php/`, `/ocs/`) is only prefixed with the instance root, and one that already starts with the root and an entry point is used as written. Anything else (a relative path, another scheme) is dropped with a warning.
- The link opens in place; `target: "_blank"` opens it in a new tab. `NcActionLink` and `NcButton` give every link `rel="nofollow noreferrer noopener"`.
- A link only navigates: it runs no handler and emits no `@header-action`. The schema (`$defs/headerAction`) refuses `href` together with `handler` or a `type` other than `handler`, and takes `href` on header actions and their `children[]`, and on a detail page's `quickActions[]` / `primaryActionByStage` entries, only; row, bulk and navigation actions and their children do not take it.
- A JS-composed entry carrying a function `handler` and `href` is a link like any other, on every page type: the `href` is resolved, the handler is dropped and never called, and a one-time `console.warn` names the entry's id. An `href` that does not resolve is dropped instead, and the handler keeps running.
- A header action's `children[]` render, and so can be links, only in the dashboard header, where `CnActionButtons` draws an action's own dropdown.

```jsonc
{
  "headerActions": [
    { "id": "add-integration", "label": "Add integration", "icon": "Plus", "href": "/apps/integriq/connections?app=stackiq&link=1" },
    { "id": "guide", "label": "Integration guide", "href": "https://example.org/guide", "target": "_blank" }
  ]
}
```

The same key works on detail, dashboard and reports pages.

## Connecting an account: a `connect` row action and `returnAction`

Some rows are connected to an outside network through a hosted sign-in. The app says what to connect. The browser posts that to the connect endpoint with the reader's session. The network's consent screen then sends the browser back to the page. The authorization code never passes through the app.

A row action of type `connect` runs the first half. It calls `prepare`, posts that answer to `start`, and sends the browser to the consent URL at `followField` in the start answer (default `url`). Only an http(s) URL or a server-relative path is followed. A failed call shows its message, and the row stays as it was. `prepare` and `start` are each a URL or `{ url, method }` (default POST), with the action tokens resolved.

The page's `returnAction` runs the second half. When the page opens with `connected=ok` in its query, it calls the endpoint once with the route's `:id` as `@objectId`, reloads the list and shows a success note. Any other `connected` value shows an error note and calls nothing. Either way, `connected` is dropped from the address, so a reload does not repeat the call.

```json
{
  "id": "SocialAccounts",
  "route": "/social-accounts/:id?",
  "type": "index",
  "config": {
    "register": "pipelinq",
    "schema": "socialAccount",
    "returnAction": "/apps/pipelinq/api/social-accounts/@objectId/attach",
    "actions": [
      {
        "id": "connect",
        "label": "Connect",
        "type": "connect",
        "prepare": "/apps/pipelinq/api/social-accounts/@objectId/connect",
        "start": "/apps/openregister/api/connections/start",
        "followField": "consent.url",
        "visibleWhen": { "field": "status", "op": "eq", "value": "disconnected" }
      }
    ]
  }
}
```

## Bespoke card-grid via `cardComponent`

The default card-grid view renders `CnObjectCard` for each row using
the page's schema. When that's not enough — e.g. softwarecatalog's
`Organisaties` page needs a profile-style card with a logo,
contactpersoon block, and a CTA button — point the manifest at a
consumer-provided card component:

```js
// src/registry.js
import OrganisatieCard from './components/cards/OrganisatieCard.vue'
export default \{ OrganisatieCard: \{ kind: 'page', component: OrganisatieCard \} \}
```

```vue
<!-- App.vue -->
<CnAppRoot
  :manifest="manifest"
  app-id="softwarecatalog"
  :registry="registry">
  <router-view />
</CnAppRoot>
```

```jsonc
// src/manifest.json — pages[]
\{
  "id": "organisaties",
  "route": "/organisaties",
  "type": "index",
  "title": "Organisaties",
  "config": \{
    "register": "softwarecatalog",
    "schema": "organisation",
    "cardComponent": "OrganisatieCard"
  \}
\}
```

The resolved card component receives `\{ item, object, schema, register, selected \}`
props and emits `click` and `select`. When the page is **not** selectable a
`click` is forwarded as `row-click`; when it **is** selectable a `click` toggles
the item's selection instead (matching the default card/row behaviour). `select`
is always forwarded as `select` on the page. `item` and `object` are aliases of
each other; pick whichever feels natural.

Resolution priority (highest first):

1. `#card` scoped slot — App.vue overrides always win.
2. `cardComponent` registry entry — manifest-driven dispatch.
3. `CnObjectCard` — the schema-driven library default.

Unknown `cardComponent` names log `console.warn` once and fall back
to the default so a misconfigured manifest never blanks the grid.

## Two-Phase Pattern

CnIndexPage uses the two-phase dialog pattern for all actions:

1. User triggers action → dialog opens
2. App handles the event (API call)
3. App calls `setResult()` on the component ref

```vue
<template>
  <CnIndexPage ref="indexPage" @delete="onDelete" />
</template>

<script>
export default {
  methods: {
    async onDelete(id) {
      try {
        await this.objectStore.deleteObject('contact', id)
        this.$refs.indexPage.setSingleDeleteResult({ success: true })
      } catch (error) {
        this.$refs.indexPage.setSingleDeleteResult({ error: error.message })
      }
    },
  },
}
</script>
```

## Documentation link

Set `documentationUrl` (and optionally `documentationLabel`) to surface a **Documentation** entry in the [`CnActionsBar`](./cn-actions-bar.md) overflow menu, alongside the built-in Request-a-feature item. It opens the link in a new tab. Empty (the default) hides it.

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnIndexPage.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnIndexPage/CnIndexPage.vue) — props, events, and named slots — and update automatically whenever the component changes (see [CLAUDE.md "Documenting components"](https://github.com/ConductionNL/nextcloud-vue/blob/beta/CLAUDE.md#documenting-components-enforced)).

<GeneratedRef />

## List view & sorting

The list view (`view-mode="list"`) and standalone sort dropdown add these props:

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `availableViewModes` | Array | `['cards','table']` | View-toggle segments; add `list` to offer the list view. |
| `listLabel` | String | `''` | Label for the list view-toggle option. |
| `listIcon` | String | `''` | MDI icon for the list view-toggle option. |
| `listConfig` | Object | `{}` | Field mapping for the default list rows (`CnObjectRow`). |
| `listComponent` | String | `''` | Custom row component, resolved against the v2 `registry` (any kind carrying a `component`) and then the legacy `customComponents` map. |
| `showSortSelect` | Boolean | `false` | Deprecated, without effect: the toolbar draws no sort select. The table sorts by its column headers; the list, card and map views by the Sort section in the index sidebar. |
| `sortSelectOptions` | Array | `[]` | The orders the index sidebar's Sort section offers in the list, card and map views: `{ value, label, order?, default?, source? }`, the order its `order` or its `value` read as one (`"-createdAt"`, `"priority:desc,title"`). An option with a `source` lists an endpoint's rows in the endpoint's order (see *An order from an endpoint*). Without them the section offers the sortable columns. |
| `sortSelectValue` | String | `''` | Deprecated, without effect: the Sort section shows the current order. |
| `defaultOrder` | String, Object or Array | `''` | The order a self-fetch page opens on when neither the address nor `sortKeys`/`sortKey` gives one (manifest `config.defaultOrder`): `"-createdAt"`, `"priority:desc,title"`, an `_order` map `{ "priority": "desc" }` or a `[{ key, order }]` list. |

The `#list-item`, `#row-icon`, `#row-badges`, and `#row-actions` slots override the list rows (see [CnObjectList](./cn-object-list.md)). Emits `@sort-change` with the chosen sort value.

## Sorting

The table view sorts by its column headers and nothing else. The list, card and map views sort through the **Sort** section of the index sidebar (Search tab): a field, Ascending or Descending, and the order the list has now ("Current order: Created, descending"). The fields are `sortSelectOptions` when the page declares them, else the sortable columns. A choice goes the way a header click goes: a self-fetched list orders by it (`_order`, kept in the address) and the page emits `sort` for a host that sorts itself. `defaultOrder` is the order the page opens on. The section is absent in the table view.

### An order from an endpoint

Some orders the server cannot sort by, such as an urgency it computes per request. A `sortSelectOptions` entry can name the endpoint that ranks the rows:

```json
{
  "value": "urgency", "label": "Urgency", "default": true, "order": "deadline",
  "source": {
    "url": "/apps/dossiq/api/work-queue",
    "rowsPath": "items", "rowPath": "case",
    "carry": ["deadlineTier"], "annotate": true,
    "searchFields": ["title", "identifier"],
    "failedNote": "Ordered by deadline: the urgency could not be computed."
  }
}
```

- Choosing it in the Sort section (it has no direction) lists the endpoint's rows in their order. The page's search box, sidebar filters and pager run over those rows in the browser, from page 1 after each change.
- `default: true` opens the page on it unless the address carries an `_order`. A column header click in the table view, or another field in the Sort section, leaves it.
- `rowsPath` names where the entries sit (`results` by default). `rowPath` names where each entry carries its row; entries without one are left out.
- `carry` copies entry fields onto each row, so `cardLayout.headPill: { field: "deadlineTier" }` draws them. With `annotate: true` they reach the rows of every other order too, matched on `idPath` (`id` by default).
- While the option is not chosen, an `annotate` source is read only for those fields: `annotateParams` (`{ "rows": "ids" }`) join `params`, so the endpoint can answer ids and carried fields instead of whole rows. Choosing the option reads it again without them; the slim rows are never listed.
- When the endpoint fails, the list orders by the option's `order` and shows `failedNote` above it.
- `selectSortOption(value)` chooses an option by its value; a saved view's `sortOption` uses it.
- A quick filter's `sourceParams` go along with the source request while that lens is selected, beside the source's own `params`, and choosing or leaving the lens reads the source again. A lens's `filter` only narrows the object fetch and the rows already loaded; `sourceParams` changes which rows the endpoint answers (`{ "label": "Including work you cover", "sourceParams": { "covering": "1" } }`, DqAanMijToegewezen).

## Folder sidebar

Set the `folderSidebar` config to render a folder navigation pane left of the list. Selecting a folder filters the list by the config's `filterField` (via the self-fetch filter); "All" clears it. Emits `@folder-change` with the selected id (and `@folder-create` when the opt-in New-folder button is used). While a folder is selected the pane keeps showing the whole set of folders it saw before the selection, so switching from one folder to another is one click; the live facet of the narrowed query would otherwise list the selected folder alone.

#### A folder that carries its own schema

A folder entry may declare `schema` (and optionally `register`, which defaults to the page's own). While that folder is selected, the page lists that register and schema instead of its own: columns, fetch, pagination, facets and the live-update subscription all follow it. "All", or a folder without `schema`, restores the page's own register and schema. Switching clears the row selection and closes any open form, delete or copy dialog, since a row of the old schema means nothing under the new one. A folder without `schema` filters the page's schema by `filterField` exactly as before.

```json
"folderSidebar": {
  "source": "custom",
  "folders": [
    { "id": "people", "name": "People" },
    { "id": "orgs", "name": "Organisations", "schema": "kvkCompany" }
  ]
}
```


Sources: `register` (fetch the folder list from an OpenRegister `register`/`schema`, mapping `idField`/`nameField`), `field` (distinct values of the current rows' `field`), `custom` (explicit `folders`), or `files` (Nextcloud folders). Example — case types as folders that filter cases:

```json
"folderSidebar": {
  "source": "register", "register": "procest", "schema": "caseType",
  "idField": "@self.uuid", "nameField": "title",
  "filterField": "caseType", "allLabel": "All cases"
}
```

`scopeViews` limits the scope's look (columns, title, count line and the other scope keys) to the view modes it names, e.g. `["table", "list"]`, so a board view keeps the page's generic look (DqWerkbord) while the scope still filters it.

`pane: false` draws no pane. The folder still comes from the deep-link filter (`/cases?caseType=<uuid>`) and its scope look (title, count line, columns, quick filters, `afterList` from the folder or its row's `x-index`) still applies, so a list narrowed to one case type looks like that case type's list without a folder column (boards DqWooVerzoeken, DqKlachten). The scope also follows the list's own filter on `filterField` after the page opened: picking exactly one value in the filter panel selects that folder, and clearing it or picking several returns the page's own look. Its filter stays a chip on the Active line, since no pane names it (DqZaken). With `fieldColumns: { element, nameKey?, valueKey? }` a scope column the page does not declare is shown as a field of the picked type, read from the row's `element` list (`properties: [{ name, value }]` on a dossiq case), instead of being dropped:

```json
"folderSidebar": {
  "source": "register", "register": "dossiq", "schema": "caseType",
  "idField": "@self.uuid", "nameField": "title",
  "filterField": "caseType", "pane": false
}
```


`title` (the pane's caption) and `allLabel` go through the app's translate. On a `groups` pane, or with `heading: true` on any other, the selected folder heads the list: its name as a heading, and under it its parent folder and its count (board DqAfdelingen: "Vergunningen" over "Fysiek domein · 18 members"). `countText` words the count (`"{count} employees"`, through the app's translate); a groups pane says "\{count\} members" without it. In the board look the pane is a card with each folder's count in a pill.

```json
"folderSidebar": {
  "source": "groups", "filterField": "group", "title": "Organisation",
  "countText": "{count} employees",
  "groups": [{ "id": "fysiek" }, { "id": "vergunningen", "parent": "fysiek" }]
}
```

An organisation's departments are its own, so a manifest can read the tree from records instead of naming groups: `parentsFrom: { register, schema, groupField?, parentField?, limit? }` lists the groups the records name (`groupField`, default `group`), each under the group in `parentField` (default `parent`), in the records' order. A parent may also be the id of another record, read as that record's group, so an organisation chart whose rows point at their parent row works as it is (dossiq's `organisatieRol`: `groupField: "ncGroupId"`, `parentField: "parentRoleId"`). When the records cannot be read, or none names a group yet, the pane lists every group, flat.

```json
"folderSidebar": {
  "source": "groups", "filterField": "group",
  "parentsFrom": { "register": "dossiq", "schema": "department" }
}
```

## A count in the subtitle (`countSubtitle`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `countSubtitle` | `String` or `Object` | `''` | A description with `{total}` replaced by the collection's total: `"{total} open cases"` reads "48 open cases". Shown in place of `description` once a total is known; before that `description` shows. Goes through the host translate function. `{ "singular": "{total} invoice", "plural": "{total} invoices" }` picks the form by the total through the app's plural translation (`translatePlural` with the app id CnAppRoot provides), so a list of one reads "1 invoice". Manifest: `config.countSubtitle`, beside `config.showTitle: true`. |

## The board header: `showTitleIcon`, `showCount`, `headerButtons`

- `showTitleIcon` (default `true`): `false` drops the icon before the title.
- `showCount` (default `true`): `false` drops the actions bar's "Showing 20 of 258" line, for a page whose `countSubtitle` already gives the total.
- `headerButtons` (default `[]`): buttons beside the title, each `{ label?, action, variant?, icon?, format?, id? }`. `action` is `add` (the Add flow; the label defaults to the Add label), `export` (the export leaf in `format`, `csv` by default, else the export dialog; with `run: "<id>"` it runs the `headerActions` entry of that id instead, and on an `entitySource` page without `run` and without a `@mass-export` listener it is not drawn, since nothing could export those rows), `actions-menu` (the page's header actions as one labelled menu button, absent when there are none), `import`, `refresh`, `save-view` (the save-current-view dialog, "Zoekopdracht opslaan" on DqZoekresultaten; it reads "Save view" without a label), or the id of a `headerActions` entry. `variant` is `primary` or `secondary` (default). They show only with `showTitle` and without a `#header` slot; when they show, the actions bar drops its Views and Actions menus, and its Add button and Export menu when a button takes that action. The `actions-menu` button takes `items`, the menu's entries in order: `header-actions` (every header action), the id of one header action, or a built-in the actions bar drops while header buttons show: `import`, `export`, `refresh`, `copy-selected`, `export-selected` (OpenRegister's JSON export of the selected rows, by `_ids`), `delete-selected` (the three disabled until a row is selected), `documentation` (a link to `documentationUrl`). A `headerActions` entry with `adminOnly: true` is left out for a viewer Nextcloud does not report as an administrator; it is not access control, the endpoint behind it checks access itself. Without `items` the menu lists the header actions only. A header action with `type: "navigate"` and a `target` URL is a link that opens in a new tab.

```json
{ "showTitle": true, "showTitleIcon": false, "showCount": false, "countSubtitle": "{total} open cases",
  "headerButtons": [{ "label": "Export", "action": "export" }, { "label": "New case", "action": "add", "variant": "primary" }] }
```

## Reference columns that show a label (`labelField`)

A column object over a `$ref` property can name the field of the referenced object to show instead of its uuid:

```json
{ "key": "case", "labelField": "title", "link": true }
```

- The page collects the distinct ids of the rows on screen and asks for them in one request per referenced schema (`useRefLabels`). Rows render first; labels fill in place.
- The label is `labelField` (dotted paths such as `person.displayName` work), then `title`, `name` or `@self.name`. An id that cannot be resolved (a deleted object) shows the id in mono.
- `link: true` links the label to the detail page the manifest declares for the referenced schema (`type: "detail"`, `config.schema`); `route` names the page id explicitly.
- Sorting by the key would sort by id, so such a column is not sortable unless it sets `sortByLabel: true` (use it when the store can sort the extended field).
- A facet over the same column lists the labels in the sidebar; the filter value stays the id.
- The column needs the `$ref` on the page schema and a register: the schema's `x-external-register`, or the page's `register`. A column that already sets `widget` is left alone.
- The labels are refetched after `setFormResult({ success: true })`.

## Personal lenses and the star column

| Prop (manifest `config.*`) | Type | Default | Description |
|------|------|---------|-------------|
| `personalLenses` | Array | `[]` | Any of `watching`, `recent`, `unread`: quick filters Following (`_watching`), Recent (`_recent`) and Unread (`_unread`), appended after the page's own quick filters. `favourite` is a deprecated alias of `watching`; asking for both gives one tab. They combine with every other filter. While Recent is active column sorting is off, because the lens owns the order. A page with no quick filters of its own gets an "All" tab first. |
| `showFollowColumn` | Boolean | `false` | Adds a first column with a compact [`CnFollowToggle`](./cn-follow-toggle.md) per row, bound to the row's `@self.watching`. Clicking it does not open the row. |
| `showFavouriteColumn` | Boolean | `false` | Deprecated alias of `showFollowColumn`. |

The `personalLenses` value `unread` adds the quick filter Unread (`_unread=true`). Rows whose `@self.unread` is true show a [`CnUnreadMarker`](./cn-unread-marker.md) in the first cell and read in bold, with no prop needed. Under the board look only a page offering that lens marks them, as the boards draw every row alike; `showUnreadRows: true` (manifest `config.showUnreadRows`) marks them in every look, for a page whose Unread chip is one of its own quick filters, and `false` never marks them.

## Shared saved views

With `allowSavedViews`, views shared with the user list under "Shared with me" in the saved-views control. Saving a view can share it with groups (read or write); an own view has a Share entry; a view shared with write access can be saved to with the current state (the body never carries `sharedWith` or `owner`); a view shared read-only can be copied with "Save as my view". See [`CnSavedViewsControl`](./cn-saved-views-control.md#views-shared-with-the-user).

## The board look: `look`, `countText`, `footerNote`, `bulkHint`, `cardFields`

With `look: "board"` (the page's `look` prop or `config.look`, else the app's `look`) the index page is drawn as the DqZaken list of the screens. Without it nothing changes.

- **Header**: no icon; the title (28px), the count line and the buttons. `countText` is a template with `{shown}` (rows on this page), `{total}`, `{sort}` (the order the list has now, as the Sort picker names it: "sorted by \{sort\}") and free text, default `"{shown} of {total}"`. The buttons render in a fixed order whatever the manifest declares: `export` (labelled "Download" by default), `actions-menu`, any other secondary button, the buildiq square, the primary button. An `add` button without an `icon` carries a plus. The buttons keep the board's look (a grey-bordered Download, a primary fill without a border) also under a theme that restyles every button.
- **Toolbar**: no band. Row 1 holds the saved-view chips (with their counts; the selected one filled), a "Save view" button, the labelled Filter button with the number of active filters, and the view switch (icon-only segments in the order table, cards, board, map). Row 2 holds the search field and, when filters are active, "Active:", one removable chip per filter and "Clear all".
- **Bulk band**: its own row between the toolbar and the table, only while rows are selected: "With the selected &lt;plural&gt;", the bulk actions and the optional `bulkHint`. With `bulkBandAlways` (`config.bulkBandAlways`) the band shows before a selection too, its buttons disabled until rows are selected, as DqZaken and DqWerkbord draw it. A bulk action's `icon` draws before its label (16px).
- **Table card**: white, radius 12, no shadow; one 34px menu button per row named "Actions for &lt;title&gt;", a grey-bordered square whatever the theme does to secondary buttons. The title column underlines the title (not its secondary line); `rowTitle: "plain"` draws it as 15px bold text without an underline over a 13px muted secondary line, as the PqTickets board does. `rowTitle: "strong"` draws it as a 14px weight 600 name in the main ink without an underline (PtInzendingen, PtNieuws), `rowTitle: "text"` as an ordinary 14px cell (PtAanvraagformulieren). The row stays clickable either way.
- **Footer**: inside the card (and under the card grid): the count text, `footerNote` after it, and numbered page links with Previous and Next. No First, Last or page-size select.
- **Cards view**: the same header, toolbar and footer; `cardFields` (default: the first four list columns) names the facts shown on each card.

```json
{ "look": "board", "showTitle": true, "countText": "{shown} of {total} open cases in your teams",
  "footerNote": "click a column header to sort", "bulkHint": "See what changes first, then run it",
  "headerButtons": [{ "action": "add", "variant": "primary", "label": "New case" }, { "action": "export" }, { "action": "actions-menu" }] }
```

## The count line while a filter narrows the list: `countTextFiltered`

`countTextFiltered` (manifest `config.countTextFiltered`) is the count line while a filter narrows the list: a filter in the address (`?sendingRef=letter-5b`), the side panel, a filter strip, or a selected quick filter tab with a `filter`. It takes the `countText` tokens, `{shown}`, `{total}` and the names of `countValues`, and works in either look. Without a filter, or without the key, the count line stays as it is.

A `countValues` entry is counted under the same filters, the address's included, so a link to one sending reads how many of its messages were read:

```json
{
  "register": "portal",
  "schema": "message",
  "countTextFiltered": "{read} of {total} read",
  "countValues": { "read": { "metric": "count", "filter": { "read": true } } }
}
```

A detail page links to the filtered list with a `facts` row whose `route` carries the query (`{ "name": "Messages", "query": { "sendingRef": "@source.sendingRef" } }`); a record without the value draws no link.

## Count text per quick filter: `countSuffixByFilter`

`countSuffixByFilter` (manifest `config.countSuffixByFilter`) adds a text to the count line, after a middle dot, while a quick filter or lens is selected. Its keys are tab ids (a saved view shown as a lens has its view id), else tab labels. A quick filter tab can carry the text itself as `countSuffix`, which comes first. The text goes through the app's translate. With several tabs selected, each selected tab's text is added. A tab without a text, an empty count line, or a page without the key keeps the count line as it is.

```json
{
  "quickFilters": [
    { "label": "All" },
    { "id": "unassigned", "label": "Unassigned", "filter": { "assignee": { "isnull": true } }, "sort": { "key": "createdAt", "order": "asc" } }
  ],
  "countSuffixByFilter": { "unassigned": "longest waiting first" }
}
```

On the Unassigned tab the line reads "12 of 40 · longest waiting first".

## The row menu edits when the row opens the detail

When a click on a row navigates to the record's detail page, the built-in View is left out of that row's menu (and of the right-click menu): viewing is what the click does. The menu offers Edit (Dutch "Bewerken", pencil icon). A row whose `viewTo` answers `null`, or a page with no row-click target, keeps View. Actions the page declares itself are not touched. The rule applies in every look.

## Presentation per scope

While a folder is selected its own filter stays quiet in the table: the table draws no header-filter chip for the `filterField` (the Active chip already names the folder), and a scope that sets its own `columns` does not get the folder's field back as a column, since every row holds the same value there.

A folder in `folderSidebar` (or the `x-index` block of the row a register-derived folder comes from) can carry the
presentation keys a query preset sets, under the same names: `title`, `quickFilters`, `cardFields`, `countText`,
`searchPlaceholder`, `footerNote`, `viewSwitch`, `addLabel`, `headerButtons`, `breadcrumb`, `headerMeta` and
`afterList`. While the folder is selected its value replaces the page's, including a value a query preset set; a key it
does not carry stays the page's. Its `columns`, `defaultSort` and `searchFields` keep working as before. A page column
the folder's `columns` names is shown even when the page hides it by default (`hidden: true`), so a column only one
case type needs stays off the general list (board DqWooVerzoeken: Requester and Received).

```json
"folders": [{
  "id": "klacht", "name": "Klachten",
  "title": "Klachten", "countText": "{total} klachten", "addLabel": "Klacht registreren",
  "breadcrumb": { "label": "Alle zaken", "route": "Cases" },
  "afterList": [{ "id": "per-onderwerp", "type": "chart", "title": "Klachten per onderwerp", "content": {} }]
}]
```

## Row actions as buttons (`widget: "actions"`)

A column `{ key: "do", label: "Doen", widget: "actions", widgetProps: { actions: ["link-case", "new-case"] } }` shows the page's row actions with those ids (or labels) as buttons on every row, in that order, where the action is visible for the row (`visible`, a locally decidable `visibleWhen`). The first is a secondary button and the rest tertiary, unless the action sets `variant`. A click runs the action as its row menu entry does, emits `action`, and does not open the row. The column does not sort (DqPostvak).

## Stat row, side panel and cards after the list (`statRow`, `sidePanel`, `afterList`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `statRow` | `Array` | `[]` | KPI tiles above the list (manifest `config.statRow`): widget definitions `{ id, type, title?, content }`, usually `type: "stat"`, drawn between the header and the toolbar in an auto-fit row (each tile at least 200px), in the listed order. |
| `afterList` | `Array` | `[]` | Cards after the list (manifest `config.afterList`): widget definitions `{ id, type, title?, content, headerLink? }` stacked full width under the list, in the listed order. A query preset or a folder scope can set its own. |
| `afterListSection` | `Object` | `null` | The section the cards after the list form (manifest `config.afterListSection`): `{ title?, subtitle?, columns? }`. A title draws a heading with the subtitle under it; `columns: 'auto'` sets the cards side by side (at least 300px each) instead of stacked. |
| `fixedFilters` | `Object` | `null` | The route query pairs that chose the page's query preset, set by CnPageRenderer. An active filter with one of these keys and values shows no removable chip. |
| `sidePanel` | `Array` | `[]` | Cards beside the list (manifest `config.sidePanel`): widget definitions `{ id, type, title?, content, headerLink? }` in a 300px column right of the toolbar and the list. Below 1024px the column sits above the toolbar. |

Two built-in widgets are made for the side panel: `saved-view-alert` ([CnSavedViewAlertWidget](./cn-saved-view-alert-widget.md), the applied saved search with its count alert) and `exports` ([CnExportsWidget](./cn-exports-widget.md), the reader's own exports). The page provides `cnIndexList` (`appliedView`, `total`, `replaceSavedView(view)`) for a widget that reads the list.

Types resolve like dashboard widgets: the app's widget registry first, then the dashboard catalog (`stat`, `table`, `people`, `stats-block` and the rest). An entry without an id, or with a type nothing resolves, is skipped with a development warning. As on a dashboard, a widget gets its whole `content` as the `content` prop and, of the individual keys, only the ones it declares as props.

```json
{
  "statRow": [
    { "id": "unassigned", "type": "stat", "content": { "label": "Without handler", "endpointSource": { "url": "/apps/dossiq/api/queue/kpis" }, "valueField": "unassigned" } }
  ],
  "sidePanel": [
    { "id": "team", "type": "TeamToday", "title": "Team today" }
  ]
}
```

### A list that chooses what the cards beside it show (`selectionFrom`)

A `record-list` card after the list with `content.selects: true` makes each row a button that chooses its record; the first row is chosen once the rows are read. A card with `selectionFrom: "<that card's id>"` shows the chosen record as its own record, so a detail-page widget's `@objectId` / `@object.<field>` tokens read it unchanged, and `{field}` in its title is filled from it. It is not drawn until the list has chosen a record (an empty list chooses none). Board DqContracts draws the supplier list with the chosen supplier's qualification and performance beside it:

```json
{
  "afterListSection": { "title": "Suppliers", "subtitle": "The supplier register, ...", "columns": "auto" },
  "afterList": [
    { "id": "suppliers", "type": "record-list", "title": "Supplier list", "content": { "register": "dossiq", "schema": "supplier", "title": "{legalName}", "presentation": "rows", "selects": true } },
    { "id": "qualification", "type": "record-list", "title": "Qualification: {legalName}", "selectionFrom": "suppliers", "content": { "register": "dossiq", "schema": "supplierQualification", "filter": { "supplier": "@objectId" } } }
  ]
}
```

## The side panel's title

The side panel (inline or hoisted to CnAppRoot) is titled with the page title as the header shows it: a `{term}` in the title is filled, never drawn raw.


## Bulk edits on the selection strip

```json
"config": {
  "bulkEdit": { "fields": ["status", "theme"] },
  "bulkTransitions": true
}
```

`bulkEdit.fields` names the properties a user may change on many rows at once. The list is the page's to give: a field that is safe to set per row (an identifier, a date of birth) is rarely safe to set on forty. **Change a field** offers only these, with the same control the edit form uses for each.

A page whose register and schema the reader picks (`config.sourcePicker: true`) cannot list fields ahead of time. `"bulkEdit": { "fields": "schema" }` offers the picked schema's settable properties: those holding one plain value (string, number, integer, boolean or an enum of those) that are not read-only, hidden from the form, immutable, a relation or a per-row format such as a uuid, e-mail or file.

`bulkTransitions: true` offers **Run a step**. The steps are never declared on the page: they come from the selected rows (`available-actions`), each with how many rows allow it.

Both run as one OpenRegister bulk job: previewed first ("38 will change, 2 are skipped, here is why"), then applied, with progress and a per-row outcome. Nothing is written until the user applies the preview. An action the instance does not list in `/api/bulk-actions` is not offered. `edit-field` and `run-step` are reserved strip ids; a `bulkActions` entry using either is dropped with a warning.

### Select all matching

On a self-fetched list with a bulk edit (or a host-managed one that passes `listQuery`), once every row on the page is ticked and more rows match, the strip offers **Select all N matching**. The strip then reads "All N matching selected" with a way back to the page, and the job selects by the list's query (filters, search, quick filter and sort, without paging) instead of by ids. Changing a filter, the search or the quick filter empties the selection. A selection above the instance ceiling is refused with the ceiling and the count, and nothing is written.
