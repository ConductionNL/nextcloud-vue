# visible-when-reads Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [dashboard-conditions-read-the-page-context](../../)

## ADDED Requirements

### Requirement: A dashboard condition reads with the page context

`CnDashboardPage` SHALL read a widget's `visibleWhen` (endpoint, source or composition) with the page's token context, so
`@workspace.<key>`, `@page.<key>` and `@config.<key>` resolve to the values the page holds, seeded defaults included. It
SHALL read a condition again when the condition or a page value it names changes, and SHALL NOT read the other
conditions again for that change.

#### Scenario: a work group gated on its own bucket
- **GIVEN** a page whose scope filter seeds `scope: mine` and a widget with `visibleWhen: { endpoint: "/apps/x/api/items?bucket=today&scope=@workspace.scope", field: "items", op: "notEmpty" }`
- **WHEN** the page evaluates the condition
- **THEN** it SHALL request `/apps/x/api/items?bucket=today&scope=mine`
- @e2e exclude {request shape; covered by tests/components/CnDashboardPageConditionContext.spec.js}

#### Scenario: the reader switches the scope
- **GIVEN** that page, evaluated
- **WHEN** the reader sets the scope to `team`
- **THEN** that condition SHALL be read again with `scope=team`, and a condition naming no page value SHALL NOT be read again
- @e2e exclude {request count; covered by tests/components/CnDashboardPageConditionContext.spec.js}

### Requirement: A switch holds its value before the widgets read

A page's workspace SHALL start with the value each `toggle` workspace filter starts with (the on or off value its
`urlKey` names in the address, else its `default`, else its off value), so a widget or condition naming that key reads
with it the first time instead of with an empty value and again once the switch mounts.

#### Scenario: Show completed starts off
- **GIVEN** a page with a `toggle` filter writing `@workspace.showDone` and a widget reading `done=@workspace.showDone`
- **WHEN** the page opens without `done` in the address
- **THEN** the widget's first read SHALL carry `done=false`
- @e2e exclude {request shape; covered by tests/utils/workspaceDefaults.spec.js}
