# dashboard-page Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [workspace-toggle-seeds-before-widgets](../../)

## ADDED Requirements

### Requirement: A page's workspace switch holds its value before its widgets read

The dashboard page SHALL start its workspace with the value each workspace switch (`style: "toggle"`) on it writes when
it is created: its `urlKey` address value when that equals its on or off value, else its scalar `default`, else its off
value. A switch gated by `visibleWhen` SHALL seed only when its content sets `seedDefault: true`.

#### Scenario: pipelinq My Work with "Show completed"
- **GIVEN** a page with a switch writing `@workspace.showDone` (no default, off value `false`) and lists plus their `visibleWhen` conditions reading `done=@workspace.showDone`
- **WHEN** the page loads without `done` in the address
- **THEN** the workspace SHALL hold `showDone: false` before any widget mounts
- **AND** each list's URL SHALL be read once, with `done=false`
- @e2e exclude {request order; covered by tests/utils/workspaceDefaults.spec.js and the perf measurement in the PR}
