# widget-chrome

## ADDED Requirements

### Requirement: A widget's own actions come first in its ⋯ menu

A widget manifest entry SHALL accept `menuActions`, a list of actions in the `headerActions` shape (label, icon, action, visibleWhen, disabledWhen). `CnWidgetRenderer` SHALL resolve it with `resolveWidgetHeaderActions(widget, context, 'menuActions')` and `CnWidgetWrapper` SHALL draw the visible ones as the first group of the ⋯ menu, followed by one separator. `headerActions` SHALL stay header buttons wherever an approved board draws them (dashboard-widget-header-actions, DqCatalogus, DqTermijnen); the menu does not repeat them. An object list's Add SHALL be listed in the same group (label from `addLabel`, icon from `addIcon`, default Plus) only when it shows no Add button, which it declares with `content.addPlacement: "menu"`; outside a card that takes menu actions the Add stays a button. A widget without any of them SHALL show no first group and no separator. (REQ-WCH-001; wording changed 19 Dec 2026 by the coordinator's decision on the 18 Dec 22:40Z question: approved boards are canon.)

#### Scenario: Mijn taken offers Nieuwe taak in its menu

- **GIVEN** an object-list widget "Mijn taken" with `menuActions: [{ label: 'Nieuwe taak', action: { type: 'open-form', schema: 'nc-task' } }]`
- **WHEN** the user opens its ⋯ menu
- **THEN** the first item SHALL be "Nieuwe taak", followed by a separator and then "Vernieuwen"
- **AND** choosing it SHALL open the create form for `nc-task`

@e2e exclude Asserted at the component edge in tests/components/CnWidgetWrapper.spec.js and tests/components/CnWidgetRenderer.spec.js; Launchpad's Mijn taken widget drives it in a browser (launchpad widget-chrome).

#### Scenario: An object list puts its Add in the menu

- **GIVEN** an object-list widget with `content.addPlacement: "menu"` and `addLabel: "Nieuwe taak"` inside a widget card
- **WHEN** the user opens its ⋯ menu
- **THEN** "Nieuwe taak" SHALL be listed in the first group, after the manifest `menuActions`
- **AND** the list SHALL draw no Add button below its rows or in its empty state

@e2e exclude Asserted at the component edge in tests/components/CnWidgetMenuAdd.spec.js.

### Requirement: The menu has a fixed order

The ⋯ menu SHALL list, from the top: `lead-items`, the widget's own actions and a separator (REQ-WCH-001), Vernieuwen, Widget aanpassen, Widget verbergen, a separator, Documentatie, Functie aanvragen, Probleem melden, then `action-items`. Items a widget does not show SHALL be left out without leaving a double separator. (REQ-WCH-002)

#### Scenario: A list widget on a dashboard

- **GIVEN** a list widget on a `CnDashboardPage` with documentation and feature requests enabled and no own actions
- **WHEN** the user opens its ⋯ menu
- **THEN** the items SHALL read Vernieuwen, Widget aanpassen, Widget verbergen, separator, Documentatie, Functie aanvragen, Probleem melden

@e2e exclude Asserted in tests/components/CnActionsMenu.spec.js.

### Requirement: Configure and hide a widget from its menu

`CnWidgetWrapper` SHALL offer "Widget aanpassen" and "Widget verbergen" when `showConfigure` and `showHide` are true (default false) and emit `configure` and `hide`. `CnDashboardPage` SHALL set both on its widgets, open the same widget form as the edit-mode cog on `configure`, also outside edit mode, and on `hide` set `hidden` on that layout entry and save the layout through the same path as the layout panel. A hidden widget SHALL come back through the Widgets button. (REQ-WCH-003)

#### Scenario: Hide a widget

- **GIVEN** a dashboard with the widget "Klanttickets"
- **WHEN** the user chooses Widget verbergen in its menu
- **THEN** the widget SHALL disappear from the grid
- **AND** the saved layout SHALL carry `hidden: true` for that entry
- **AND** the Widgets button SHALL list it as hidden

@e2e exclude Asserted in tests/components/CnDashboardPage.spec.js; Launchpad drives it in a browser.

### Requirement: Only the menu sits in the header's right corner; the link is in the footer

`headerLink.placement` SHALL default to `footer`. The footer link SHALL be centred, 40 px tall. `CnObjectListWidget.viewAllRoute` and `CnTasksWidget.viewAllRoute` SHALL NOT draw their own link; they SHALL provide `cnWidgetFooterLink` (`{ label, route | href }`) and the wrapper SHALL draw it. An explicit `headerLink` SHALL win over a provided one. `placement: 'title'` and `placement: 'actions'` SHALL keep working as explicit opt-ins; a link with a `lead` text and no placement is a line of header prose and SHALL stay in the header. The `actions` slot SHALL be drawn left of the menu. The menu trigger SHALL be labelled "Acties voor {title}". (REQ-WCH-004)

#### Scenario: An object list's see-all link moves to the footer

- **GIVEN** an object-list widget with `viewAllRoute: 'tasks'` and label "Alle taken"
- **WHEN** it renders
- **THEN** exactly one link "Alle taken" SHALL be drawn, centred in `.cn-widget-wrapper__link-footer`
- **AND** the header's right corner SHALL contain only the ⋯ menu button

@e2e exclude Asserted in tests/components/CnWidgetWrapper.spec.js and tests/components/CnObjectListWidget.spec.js.

### Requirement: Complete a record from its row

`CnObjectListWidget` SHALL accept `content.rowCheck: { field, doneValue, undoneValue?, undo? }`, which adds a leading `check` column to `CnDataTable` (separate from the selection column): a 44 px button around a 22 px box, labelled "{title} afronden" or "{title} heropenen", operated by click, Space and Enter. Checking SHALL PATCH `field` to `doneValue` through the object store; on success the row SHALL keep a done state for 600 ms, then leave with a 160 ms height transition (none under `prefers-reduced-motion`), and an undo toast "Taak afgerond · Ongedaan maken" with `role="status"` SHALL show for 6 seconds. Undo SHALL PATCH the previous value (or `undoneValue`) and put the row back at its index. When the PATCH fails the row SHALL stay and the error SHALL be shown. (REQ-WCH-005)

#### Scenario: Complete and undo a task

- **GIVEN** "Mijn taken" with `rowCheck: { field: 'status', doneValue: 'done', undo: true }` and the task "Offerte sturen"
- **WHEN** the user checks "Offerte sturen afronden"
- **THEN** the object SHALL be saved with `status: 'done'`
- **AND** after 600 ms the row SHALL leave and the toast SHALL show
- **WHEN** the user chooses Ongedaan maken within 6 seconds
- **THEN** the object SHALL be saved with its previous status and the row SHALL be back in its place

@e2e exclude Asserted in tests/components/CnDataTable.spec.js and tests/components/CnObjectListWidget.spec.js; Launchpad completes a real VTODO in a browser (STATUS:COMPLETED).

#### Scenario: Save on a declared endpoint for a read-only projection

- **GIVEN** "Mijn taken" lists the read-only `nc-task` projection with `rowCheck: { field: 'status', doneValue: 'completed', endpoint: '/apps/openregister/api/tasks/{id}' }`
- **WHEN** the user checks a task, and later chooses Ongedaan maken
- **THEN** both saves SHALL be a PATCH of `{ status: <value> }` on that endpoint with the row's id, not on the object URL
- **AND** an endpoint that does not start with `/apps/` or has no `{id}` SHALL be ignored, and the object URL used

@e2e exclude Asserted in tests/components/CnObjectListWidgetRowCheck.spec.js; the live write is OpenRegister's PATCH /api/tasks/{uid}.

### Requirement: Primary inline row actions and the patch action

An inline row action SHALL accept `variant: 'primary'` (filled pill) next to the default tonal pill. The action dispatcher SHALL accept `{ type: 'patch', set: { <field>: <value> } }`, which saves the row's object with those fields through the same path as `object-op` with `op: 'patch'`, `@user` resolving to the current user id. After a patch the row SHALL re-render with the new values and SHALL NOT leave. (REQ-WCH-006)

#### Scenario: Pick up a new ticket

- **GIVEN** a ticket row with status `new` and the inline action `{ label: 'Oppakken', variant: 'primary', visibleWhen: { field: 'status', value: 'new' }, action: { type: 'patch', set: { status: 'open', assignee: '@user' } } }`
- **WHEN** the user chooses Oppakken
- **THEN** the ticket SHALL be saved with `status: 'open'` and the current user as assignee
- **AND** the row SHALL stay and no longer show Oppakken

@e2e exclude Asserted in tests/components/CnRowActions.spec.js and tests/utils/actionsDispatcher.spec.js.

### Requirement: Join a call from the calendar widget

`CnCalendarWidget` SHALL accept `content.joinAction: { field, label }`. An event whose `field` holds a URL SHALL show a "Deelnemen" pill linking to it: filled while the event runs, outlined before it starts, absent after it ended or without a URL. The row itself SHALL keep opening the event. (REQ-WCH-007)

#### Scenario: A running meeting

- **GIVEN** an event from 10:00 to 10:30 with `callUrl` set and `joinAction: { field: 'callUrl', label: 'Deelnemen' }`
- **WHEN** the widget renders at 10:10
- **THEN** the event SHALL show a filled "Deelnemen" link to the call URL

@e2e exclude Asserted in tests/components/CnCalendarWidget.spec.js with a fixed clock.

### Requirement: Empty cells are empty; dates within the week are relative

`CnCellRenderer.applyBuiltinFormat()` and the aggregate fallbacks SHALL return `''` for a missing value. A column SHALL still show a placeholder when it sets `emptyValue`. The date format `{ style: 'date', relative: 'week' }` SHALL render Vandaag, Morgen, Gisteren, a short weekday with date inside the current week and a short date outside it, in a `<time datetime>`, with `cn-cell--today` for today and `cn-cell--overdue` for a past date while the row is not done. (REQ-WCH-008)

#### Scenario: A task without a due date

- **GIVEN** a task row without `dueDate` in a column without `emptyValue`
- **WHEN** the row renders
- **THEN** the due date cell SHALL be empty, not a dash

@e2e exclude Asserted in tests/components/CnCellRenderer.spec.js and tests/components/CnDataTable.spec.js.

### Requirement: One hover and focus for every widget

`CnWidgetWrapper` SHALL draw one hover and `:focus-within` edge for a widget that acts: with the `interactive` prop, with a header or footer link, or when its content holds a clickable stat card (`.cn-kpi-card--clickable`) or linked table rows (`.cn-table-row--linked`). That rule SHALL draw the hover and `:focus-within` edge (`--color-primary-element` border, `0 2px 8px var(--color-box-shadow)`, 160 ms, no transform). `kpi-card.css` SHALL NOT draw its own border or shadow hover; a clickable stat card SHALL remain one tab stop. (REQ-WCH-009)

#### Scenario: Hover a KPI card and a list widget

- **GIVEN** a dashboard with a clickable stat card and a list widget
- **WHEN** the user hovers each in turn
- **THEN** both SHALL draw the same border colour and shadow, from the same wrapper rule

@e2e exclude Asserted in tests/components/CnWidgetWrapperInteractive.spec.js (class) and by the board comparison of the laptop measurement (MEASURE PLEASE).
