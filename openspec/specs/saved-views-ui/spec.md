# saved-views-ui Specification

## Purpose
TBD - created by archiving change saved-views-ui. Update Purpose after archive.

## Requirements

### Requirement: opt-in saved-views control

CnIndexPage SHALL render a saved-views dropdown (CnSavedViewsControl) in its toolbar actions area only when the `allowSavedViews` prop is `true`. The default SHALL be `false` and fully backwards compatible.

#### Scenario: control absent by default

- GIVEN a CnIndexPage without the `allowSavedViews` prop
- WHEN the page renders
- THEN no saved-views control is present AND no views API request is made

#### Scenario: control present when enabled

- GIVEN a CnIndexPage with `allowSavedViews: true`
- WHEN the page renders
- THEN the Views dropdown renders in the toolbar actions area

---

### Requirement: view listing

When enabled, CnIndexPage SHALL fetch the user's views from `GET /apps/openregister/api/views` on creation and list them (own + public, as scoped server-side) in the dropdown, with loading and empty states.

#### Scenario: views fetched and listed

- GIVEN the views API returns two views
- WHEN the page is created with `allowSavedViews: true`
- THEN `GET /apps/openregister/api/views` is called once AND both view names appear as menu entries

#### Scenario: empty state

- GIVEN the views API returns no views
- WHEN the dropdown renders
- THEN a "No saved views yet" caption is shown instead of view entries

---

### Requirement: apply view via route query

Selecting a view SHALL replace the route query with the view's stored state: stored filters as plain query keys, search as `_search`, sort as `_order`. `_order` is the JSON-encoded ordered array `[{ key, order }, …]` — the one spelling every other list in the library writes and the only one OpenRegister's object API reads. `_sortKey`/`_sortOrder` SHALL NOT be written or read; a link carrying them SHALL open in the page's default order. Pagination (`_page`) SHALL NOT be carried over. The component SHALL emit `apply-view` with the applied view.

A view is applied onto the page's own address. No saved view SHALL have an address of its own.

This retracts `saved-view-as-a-place`, which gave every view of a declaring page a route, a presentation and a pin in the navigation. It was built and it worked; what it wrote into the address was a sort format nothing in the stack read, and a view stores filters, a search term and a sort — not enough to be somewhere you go. Its four requirements are withdrawn, not modified: the library keeps no redirect for the addresses it minted, because it cannot know which app minted which.

#### Scenario: apply writes filters, search and sort into the route query

- GIVEN a listed view whose stored query is `{ filters: { status: 'open' }, search: 'urgent', sort: [{ key: 'created', order: 'desc' }] }`
- WHEN the view's menu entry is clicked
- THEN `$router.replace` is called with query `{ status: 'open', _search: 'urgent', _order: '[{"key":"created","order":"desc"}]' }`

#### Scenario: filter-only view omits reserved keys

- GIVEN a listed view whose stored query has filters only (empty search, null sort)
- WHEN the view is applied
- THEN the resulting route query contains only the filter keys — no `_search`, `_order`, or `_page`

#### Scenario: a chained sort survives the round trip

- GIVEN a listed view whose stored `sort` names a primary key and a tie-breaker
- WHEN the view is applied
- THEN `_order` carries both entries, in the stored order

#### Scenario: a sort stored before sorts could be chained still applies

- GIVEN a listed view whose stored `sort` is the single object `{ key: 'created', order: 'desc' }`
- WHEN the view is applied
- THEN it applies as a one-entry sort, exactly as an array of one would

#### Scenario: a sort in the address is applied on a cold open

- GIVEN an address carrying `_order` and no other list state
- WHEN the page is opened in a tab that never applied the view
- THEN the list SHALL be sorted by it, without the view having to be re-applied

---

### Requirement: clearing leaves nothing of the view behind

"Clear all" SHALL remove everything an applied view wrote into the address: its filter keys, its search term and its sort. A view sets state the reader did not choose and cannot see the origin of, so a clear that left any of it behind would leave the list in a state no control on the page could undo.

#### Scenario: clearing after applying a view empties the query

- GIVEN a view carrying filters, a search term and a sort has been applied
- WHEN "Clear all" is used
- THEN the route query SHALL carry none of the view's filter keys, no `_search` and no `_order`

---

### Requirement: save current view

"Save current view…" SHALL open a dialog (CnSaveViewDialog) collecting a required name and an optional public toggle, and persist the CURRENT route-query state via `POST /apps/openregister/api/views` using the direct-`query` payload shape `{ name, description, isPublic, isDefault, query: { filters, search, sort } }`. `sort` SHALL be the ordered array `[{ key, order }, …]`, so a chained sort survives the save, or `null` when there is no sort. The single-object form `{ key, order }` SHALL still be read, because every view stored before sorts could be chained carries it.

A save SHALL say which way it went, by name. On success a toast SHALL name the view that was saved; a closing dialog is the only other signal, and a dialog closing is also what a cancel looks like. On failure a toast SHALL say the view was not saved, AND the dialog SHALL stay open carrying the reason — the toast is what the person notices, the dialog is where the name and the toggle still are to correct and retry, and a dialog that merely stayed open reads as one not yet submitted. Neither toast SHALL be able to fail the save it reports on.

#### Scenario: save posts the exact payload derived from the route query

- GIVEN the current route query is `{ status: 'open', _search: 'urgent', _order: '[{"key":"name","order":"asc"}]', _page: '2' }`
- WHEN the user saves the view as "Saved" with the public toggle on
- THEN `POST /apps/openregister/api/views` receives `{ name: 'Saved', description: '', isPublic: true, isDefault: false, query: { filters: { status: 'open' }, search: 'urgent', sort: [{ key: 'name', order: 'asc' }] } }` (no `_page` leakage)

#### Scenario: empty name is rejected client-side

- GIVEN the save dialog is open with an empty name
- WHEN the Save button is clicked
- THEN no POST is made

#### Scenario: failed save keeps the dialog open

- GIVEN the views API rejects the POST
- WHEN the save is confirmed
- THEN the dialog remains open with the error shown and the form re-enabled

#### Scenario: a saved view says so

- GIVEN the views API accepts the POST for a view named "Saved"
- WHEN the save is confirmed
- THEN a success toast SHALL name "Saved" and no error toast SHALL be shown

#### Scenario: a view that could not be saved says so, and still says why

- GIVEN the views API rejects the POST for a view named "Doomed"
- WHEN the save is confirmed
- THEN an error toast SHALL name "Doomed", no success toast SHALL be shown, and
  the dialog SHALL still carry the reason the API gave

---

### Requirement: delete own views only

The dropdown SHALL offer a delete entry ONLY for views whose `owner` equals the signed-in user's uid. Delete SHALL be confirm-gated (CnConfirmDialog) and call `DELETE /apps/openregister/api/views/{id}`, removing the view from the list on success. (OpenRegister additionally enforces owner scoping server-side — a foreign id 404s.)

#### Scenario: delete affordance is ownership-gated

- GIVEN the list contains one view owned by the current user and one owned by another user
- WHEN the dropdown renders
- THEN exactly one delete entry is present, on the own view

#### Scenario: confirmed delete removes the view

- GIVEN the delete confirmation dialog is open for an own view
- WHEN the user confirms
- THEN `DELETE /apps/openregister/api/views/{id}` is called AND the view disappears from the list

### Requirement: a saved view drives a dashboard widget

The widget catalogue SHALL carry a `saved-view` type whose configuration is
one saved view id and a row limit.

The widget SHALL read the register, the schema, the filter, the order and
the columns from the view at render time. It SHALL NOT copy any of them into
its own configuration or into a stored layout, because a copy stops
answering the reader's question the first time they edit the view and
nothing on the card says so.

#### Scenario: the widget lists what the view selects

- GIVEN a saved view over cases assigned to the reader's district
- WHEN the reader adds a `saved-view` widget bound to it
- THEN the card lists the cases that view selects

#### Scenario: the widget follows an edited view

- GIVEN a dashboard carrying a `saved-view` widget
- WHEN the reader edits that view on the index page and reloads the
  dashboard
- THEN the card shows the edited view's rows

### Requirement: a saved-view widget is the one data widget a user may add

The `saved-view` type SHALL declare `userAddable: true`, so
`listUserAddableWidgetTypes()` offers it.

Every other data widget asks for a register and a schema, which a user does
not have in front of them, so offering one offers a widget they cannot
finish and the failure arrives as a blank card rather than a refusal. A
saved view carries both, which is what makes this type safe to offer.

#### Scenario: a reader adds a widget without naming a register

- GIVEN a reader on a dashboard with `userLayout` enabled
- WHEN they open the add-widget modal
- THEN `saved-view` is offered
- AND choosing a view finishes the configuration with no register or schema
  asked for

#### Scenario: a reader with no views sees an empty state

- GIVEN a reader who has saved no views and can see no public ones
- WHEN they open the `saved-view` configuration
- THEN an empty state names that there are no views yet
- AND no blank select is rendered

### Requirement: a view that cannot be read is refused, not emptied

When the view a widget names cannot be read, whether it was deleted or its
scope was narrowed, the widget SHALL render a refusal naming the view.

An empty card and a view that went away look identical, and only one of them
is somebody's problem.

#### Scenario: a deleted view is named

- GIVEN a dashboard widget bound to a view that has since been deleted
- WHEN the dashboard renders
- THEN the card names the missing view
- AND does not render the empty-result state

#### Scenario: an empty result is still an empty result

- GIVEN a readable view that currently selects no rows
- WHEN the dashboard renders
- THEN the card renders the empty-result state and not a refusal

### Requirement: A saved view can bring the values its count line names

A saved view's `overrides` MAY carry `countValues`. While the view is applied the page MUST use them in place of the
page's own `countValues`; a view without them MUST leave the page's values in force.

#### Scenario: The view's line fills

- GIVEN a view with `countText` "{open} open cases." and `countValues.open` counting the open cases
- WHEN the reader applies it
- THEN the count line reads the number of open cases

#### Scenario: A view without values keeps the page's

- GIVEN a page with `countValues` and a view that sets only `countText`
- THEN the page's `countValues` stay in force

### Requirement: A view can override the page config while it is active

A default view's `overrides`, or a saved view's `query.overrides`, SHALL be laid over the index page's config while that view is applied. Only the allowed page config keys, `header`, the aliases `tabs` and `views`, `sortOption`, `slots` and `badge` SHALL be read. Clearing the view, applying a view without overrides, or following a link to the page without `savedView` SHALL restore the page's own config.

#### Scenario: Assigned to me opens in cards with its own header

- **GIVEN** the Cases page declares the default view `my-work` with `overrides: { title, viewMode: 'cards', viewModes: ['cards', 'table'], columns }`
- **WHEN** the reader opens the view
- **THEN** the page shows that title, opens in cards with a cards/table toggle, and lists those columns

#### Scenario: Leaving the view restores the page

- **GIVEN** the view `my-work` is applied
- **WHEN** the reader clears it, or follows the plain Cases menu entry
- **THEN** the page shows its own title, view modes and columns again

#### Scenario: The team queue keeps its base filter

- **GIVEN** a view with `lockedFilters: { assignee: 'IS NULL' }`
- **WHEN** it is applied
- **THEN** the list shows only unassigned cases, and clearing the filters does not remove that condition

#### Scenario: A view fills a slot

- **GIVEN** a view with `slots: { 'below-header': ['WorkloadSummaryBar'] }`
- **WHEN** it is applied
- **THEN** the registry component WorkloadSummaryBar is drawn below the header, and only while the view is active

### Requirement: A view can select a sort option

A view's `overrides.sortOption` SHALL select the sidebar sort entry (`sortSelectOptions`) with that value when the view is applied, including one whose rows come from an endpoint. Leaving the view SHALL undo an endpoint order the view selected.

#### Scenario: Assigned to me is ordered by urgency

- **GIVEN** a view with `sortOption: 'urgency'` and a sort option `urgency` with an endpoint source
- **WHEN** the view is applied
- **THEN** the list shows the endpoint's rows in its order

### Requirement: A view in the menu can show a count

A view's `overrides.badge` SHALL put a count on its "My views" menu entry. `true`, or `count: true`, SHALL count the view's own list: the page's register, schema and base filter with the view's filters. `counterVariant: attention` SHALL draw the attention pill.

#### Scenario: The team queue shows how many cases wait

- **GIVEN** the default view `team-queue` with `badge: { counterVariant: 'attention' }`, added to the menu
- **WHEN** the menu draws
- **THEN** its entry shows the number of cases matching the view, as an attention pill

### Requirement: A board card can draw a description, chips and an overdue date

The board card's record layout SHALL draw `description` as a line cut at `maxLength` characters (140 by default), `chips` as one pill per entry whose field holds a value, its text read through the entry's formatter, and `footerDate` in its `overdueVariant` tone once the date has passed.

#### Scenario: Assigned to me as cards

- **GIVEN** a card layout with `description: { field: 'description', maxLength: 140 }`, `chips: [{ field: 'caseType', formatter: 'caseTypeName' }]` and `footerDate: { field: 'deadline', overdueVariant: 'error' }`
- **WHEN** a case past its deadline is drawn
- **THEN** the card shows the cut description, the case type by name, and the deadline in red

### Requirement: A view can turn off the header filters and the built-in row actions
A view's `overrides` MUST pass `showEditAction`, `showCopyAction`, `showDeleteAction` and `headerFilters` through as the
CnIndexPage props of the same name while the view is active.

#### Scenario: A view without row actions or column filters
- GIVEN a default view with `overrides: { actions: [], showEditAction: false, showCopyAction: false, showDeleteAction: false, headerFilters: false }`
- WHEN the view is applied
- THEN the page config carries those values
- AND the list draws no row actions column and no filter button on its column heads

### Requirement: The column chooser leads the board header buttons
Under the board look `orderedHeaderButtons` MUST rank a `columns` button before Export; without the board look the
declared order MUST stay.

#### Scenario: Kolommen, Exporteren, Nieuwe zaak
- GIVEN header buttons export (tertiary), columns (tertiary) and add (primary) under the board look
- WHEN the header renders
- THEN the order MUST be columns, export, the buildiq square, add

### Requirement: The share picker can be limited to the reader's groups

The saved-view share picker SHALL offer only the groups the current user is in when `shareGroups` is `mine`, only the
named groups when it is an array of group ids, and every group the sharee API answers when it is `all` or unset. People
SHALL stay pickable in every case.

#### Scenario: a team lead shares a view
- **GIVEN** an index page with `savedViewsShareGroups: "mine"` and a reader in group Vergunningen only
- **WHEN** the reader opens the share picker of a saved view
- **THEN** Vergunningen is offered and no other group is
