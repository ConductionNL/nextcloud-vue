# view-switch-containers Specification

## Purpose

Let a user arrange the grid inside each view of a page for themselves, and
keep that arrangement per view.

## Requirements

### Requirement: A user arranges each view for themselves

When a dashboard or detail page has `userLayout: true` and `views`, the user
SHALL be able to drag and resize the widgets of the chosen view: on a
dashboard while edit mode is on, on a detail page while "Arrange view" is on.
The arrangement SHALL be stored per view, per page and per user as a user
preference under `dashboard-layout.<page>.view.<view>`, written to the server
and mirrored in the browser, and SHALL be saved once when the user leaves edit
mode (dashboard) or presses "Done" (detail page), never per drag. The view's
manifest `layout` SHALL NOT be changed by a user's arrangement. The manifest
decides which widgets a view has; the stored record only moves them. A page
without `userLayout` SHALL read no view arrangement and keep writing a drag
into the manifest view, as before.

#### Scenario: The stored arrangement renders

- **GIVEN** a dashboard with `userLayout: true` and a stored record for view `mine` that puts `my-cases` at column 6
- **WHEN** the page opens on view `mine`
- **THEN** `my-cases` renders at column 6

#### Scenario: A drag is stored on leaving edit mode

- **GIVEN** a dashboard with `userLayout: true` in edit mode
- **WHEN** the user drags `my-cases` in view `mine` twice and leaves edit mode
- **THEN** one record is written for `dashboard-layout.dash.view.mine` with the last position
- **AND** the manifest layout of view `mine` is unchanged

#### Scenario: Each view keeps its own arrangement

- **GIVEN** the user moved a widget in view `mine`
- **WHEN** they switch to view `team`
- **THEN** `team` renders its own layout and leaving edit mode stores only `mine`

#### Scenario: The arrangement is remembered on the next visit

- **GIVEN** the user stored an arrangement of view `mine`
- **WHEN** the page opens again
- **THEN** the arrangement renders from the browser mirror before the server answers

#### Scenario: A detail page arranges a view

- **GIVEN** a detail page with `userLayout: true` and views
- **WHEN** the user presses "Arrange view", moves a widget and presses "Done"
- **THEN** the view grid was draggable only while arranging and the record for that view is stored

### Requirement: Resetting a view restores its manifest layout

A reset SHALL drop the user's record for the chosen view, render that view
with its manifest layout and emit `view-layout-reset` with `{ view }`. Other
views SHALL keep the user's arrangement. A dashboard with `userLayout` SHALL
offer "Reset layout" in edit mode, which resets the page's own grid and the
chosen view. A detail page SHALL offer "Reset view" while arranging.

#### Scenario: Reset returns one view to the manifest

- **GIVEN** stored arrangements for views `mine` and `team`
- **WHEN** the user presses "Reset layout" on view `mine`
- **THEN** `mine` renders its manifest layout, its record is emptied, and the record for `team` is unchanged

### Requirement: A page declares views that each hold a widget grid

CnDashboardPage and CnDetailPage SHALL accept `views`, a list of
`{ id, label, icon?, widgets, layout, emptyText? }`. The page SHALL render the
chosen view's `layout` with the same grid component and widget rendering it
uses for its own `layout`, in a region below the page's own grid. Choosing
another view SHALL replace the region's widgets with that view's widgets.
`defaultView` names the view chosen when nothing else decides; without it the
first view is chosen. The page's own `widgets` and `layout` keep rendering
above the region.

#### Scenario: Switching renders the other view's widgets

- **GIVEN** a dashboard with views `mine` (widget `my-cases`) and `team` (widget `team-cases`)
- **WHEN** the user chooses `team` in the switch
- **THEN** the region shows `team-cases` and no longer shows `my-cases`

#### Scenario: The default view opens first

- **GIVEN** a page with views `mine` and `team` and `defaultView: "team"`, no `view` in the address and nothing stored
- **WHEN** the page renders
- **THEN** the `team` view is checked and its widgets render

#### Scenario: A detail page switches views in its header

- **GIVEN** a detail page with views `overview` and `documents`
- **WHEN** the user chooses `documents` in the switch in the page header
- **THEN** the region shows the `documents` widgets

### Requirement: The chosen view is linkable and remembered

The page SHALL write the chosen view to the address as the `view` query
parameter (replacing the history entry) and to the user's preferences (the
app's preferences endpoint, mirrored in the browser) under a key made of the
page id, else the route name. On load the page SHALL take the view from the address
first, then from the store, then `defaultView`, then the first view. An id
that names no view SHALL be ignored.

#### Scenario: The address wins over the stored view

- **GIVEN** `team` is stored for the page and the address carries `?view=mine`
- **WHEN** the page renders
- **THEN** the `mine` view is checked

#### Scenario: A chosen view is written to the address and the store

- **WHEN** the user chooses `team`
- **THEN** the router replaces the address with `view=team` in its query, keeping the other query keys
- **AND** the store holds `team` for this page

#### Scenario: A stored view opens when the address names none

- **GIVEN** `team` is stored for the page and the address carries no `view`
- **WHEN** the page renders
- **THEN** the `team` view is checked

### Requirement: A greeting header can switch the page's views

CnHeaderWidget SHALL accept `content.views.options[]` entries with a `view`
instead of a `route`. Such an option selects that view of the page the widget
sits on. When a widget in the page's own `widgets` declares such options, the
page SHALL NOT draw a second switch. Options with a `route` SHALL keep
navigating as before.

#### Scenario: The header switch selects a view

- **GIVEN** a dashboard whose greeting header has options `{ label: "My work", view: "mine" }` and `{ label: "My team", view: "team" }`
- **WHEN** the user chooses "My team" in the header
- **THEN** the region shows the `team` view's widgets and the page draws no second switch

#### Scenario: Route options keep navigating

- **GIVEN** a header with options carrying `route`
- **WHEN** the user chooses one
- **THEN** the router pushes that route

### Requirement: The view switch is accessible

The switch SHALL be a radio group with an accessible name (`viewsLabel`, else
"View") whose options carry `aria-controls` pointing at the view region. The
region SHALL be a `region` landmark named after the chosen view. Arrow keys,
Home and End SHALL move the choice, and focus SHALL stay on the control after
the view changes.

#### Scenario: The options control the region

- **WHEN** a page with views renders
- **THEN** every option's `aria-controls` equals the region's `id`, and the region has `role="region"` and the chosen view's label as its name

#### Scenario: Focus stays on the control

- **GIVEN** focus is on the checked option
- **WHEN** the user presses the right arrow key
- **THEN** the next view is chosen and focus is on its option

#### Scenario: No axe violations

- **WHEN** a dashboard with views renders
- **THEN** axe reports no violations for the switch and the region

### Requirement: A view with nothing to draw says so

When the chosen view has no layout entries, or every entry is hidden, the
region SHALL show an empty state with a sentence: the view's `emptyText`, else
"This view has no widgets yet."

#### Scenario: An empty view shows a sentence

- **GIVEN** a view `team` with no widgets
- **WHEN** the user chooses it
- **THEN** the region shows "This view has no widgets yet." and no grid

### Requirement: The page title follows the open view

When the open view of a dashboard declares a `title`, CnDashboardPage SHALL render that title, translated, as the page
heading. A view without a `title` SHALL leave the page's own title.

#### Scenario: My team

- **GIVEN** views "My work" and "My team" with title "Team work" translated as "Mijn team"
- **WHEN** the "My team" view is open
- **THEN** the page heading reads "Mijn team"

### Requirement: A view is offered only to the readers its condition names

A page view MAY carry `visibleWhen`, the condition a widget takes. The page MUST offer the view only when the condition holds for the reader, and MUST NOT offer it while the condition has not answered or when it cannot be read. When the views left out leave one view, the page MUST NOT draw the switch. An address or a stored choice naming a view that is not offered MUST open the default view instead.

#### Scenario: A mentor sees the Mentor view
- **GIVEN** Today declares a Teacher view and a Mentor view whose `visibleWhen` reads `classes` from the mentor-classes endpoint with `notEmpty`
- **WHEN** a teacher who mentors H4b opens Today
- **THEN** the switch offers Teacher and Mentor

#### Scenario: A teacher who mentors no group sees no switch
- **GIVEN** the same views
- **WHEN** a teacher who mentors no group opens Today, or the endpoint cannot be read
- **THEN** the page draws no switch and shows the Teacher view

### Requirement: A view can be offered by the reader's role without a request

A page view MAY carry `visibleIf`, the test a menu entry takes, against the manifest runtime. The page MUST decide it without a request, MUST offer the view only when it holds, and MUST NOT offer it when the manifest has no runtime data. When a view carries both `visibleIf` and `visibleWhen`, the page MUST offer it only when both hold, and MUST NOT read its `visibleWhen` when `visibleIf` fails. A view without `visibleIf` MUST behave as before.

#### Scenario: A view shown by the user's role needs no request
- **GIVEN** a dashboard page whose view declares `visibleIf` on `user.primaryRole`
- **WHEN** the page opens for a user whose role matches
- **THEN** the view is offered without any condition request, and its widgets' reads start in the first wave

#### Scenario: A view hidden by the user's role
- **GIVEN** the same view, also carrying a `visibleWhen`
- **WHEN** a user whose role does not match opens the page
- **THEN** the view is not offered and its `visibleWhen` is not read

#### Scenario: Existing visibleWhen views keep working
- **GIVEN** views with `visibleWhen` on an endpoint and no `visibleIf`
- **WHEN** the page opens
- **THEN** each condition is read and only the views whose condition holds are offered
