# dashboard-page Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [workspace-defaults-before-widgets](../../)

## ADDED Requirements

### Requirement: A page's workspace filters hold their values before its widgets read

The dashboard page SHALL start its workspace with the value each workspace filter on it will hold: a plain-choice
filter's scalar `default`, or its `urlKey` address value when that names one of its configured options, for every
control of a bar. A filter gated by `visibleWhen` SHALL seed only when its content sets `seedDefault: true`. A filter
that finds its value already in the workspace SHALL NOT write it again.

#### Scenario: a list reads a filter's default on its first fetch
- **GIVEN** a page with a workspace filter writing `@workspace.lens` with `default: "all"`, and a list reading `@workspace.lens`
- **WHEN** the page mounts
- **THEN** the workspace SHALL hold `lens: "all"` before any widget mounts, so the list's first read carries it
- @e2e exclude {request order; covered by tests/components/CnDashboardPageWorkspaceDefaults.spec.js}

#### Scenario: a gated filter
- **GIVEN** a filter with `visibleWhen` and `default: "mine"`
- **THEN** the workspace SHALL hold no value for its key, unless its content sets `seedDefault: true`
- @e2e exclude {configuration rule; covered by tests/utils/workspaceDefaults.spec.js}
