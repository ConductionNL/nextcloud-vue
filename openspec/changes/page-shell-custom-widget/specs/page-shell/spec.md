## ADDED Requirements

### Requirement: A tab can be one registered component over the whole panel

A `tabs` widget tab that declares `widget` with the name of a component in the app's registry, and `fill: true`, MUST render that component as the whole panel, with no heading above it, at the panel's full width and height. The component MUST receive the record (`object`), its id (`objectId`) and the route params (`routeParams`); the tab's own `props` MAY add to or override them.

#### Scenario: A fill tab hosts a registered component
- GIVEN a `type: "detail"` page whose tab declares `{ "widget": "BoardEditor", "fill": true }`
- WHEN the tab opens
- THEN the component fills the tab's full width and height and receives the record, its id and the route params

#### Scenario: A tab naming an unregistered component shows the empty state
- GIVEN a tab that declares `{ "widget": "Missing" }` and no registry entry `Missing`
- WHEN the tab opens
- THEN the panel shows the missing-widget empty state

### Requirement: Tabs can be addressed by path

A page that declares `tabRoutes: true` MUST open the tab whose `path` matches the last segment of the address, MUST change the path when the reader switches tabs, and MUST keep an address with `?_tab=<id>` working.

#### Scenario: A path opens its tab
- GIVEN a page with `"tabRoutes": true` and a tab with `path: "board"`
- WHEN the user opens `/projects/12/board`
- THEN the Board tab is open, switching tabs changes the path, and Back returns to the previous tab

### Requirement: A tool page draws the shared chrome without a record

A page with `type: "tool"` MUST draw the shared header, breadcrumbs and header actions above its one registered component, without loading a record.

#### Scenario: A tool page has the shared header
- GIVEN a page with `"type": "tool"` and one registered component
- WHEN it renders
- THEN the shared header, breadcrumbs and header actions are drawn above the component

### Requirement: A tool or tab can bleed to the full content area

A tool or tab with `bleed: true` MUST let its component use the full content area while the app navigation stays.

#### Scenario: A bleeding tool uses the full content area
- GIVEN a tool or tab with `"bleed": true`
- WHEN it renders
- THEN the component may use the full content area while the app navigation stays

### Requirement: A dirty component is guarded on leave

When a registered component emits `dirty`, leaving its tab or page MUST ask first through the shared unsaved-changes guard.

#### Scenario: Leaving a dirty editor asks first
- GIVEN the registered component emits `dirty`
- WHEN the user leaves the tab or page
- THEN the shared unsaved-changes guard asks first
