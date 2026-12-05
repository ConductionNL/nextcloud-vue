# Tasks: workspace-toggle-seeds-before-widgets

### Task 1: A page's workspace switch holds its value before its widgets read
- **spec_ref**: `openspec/changes/workspace-toggle-seeds-before-widgets/specs/dashboard-page/spec.md#requirement-a-pages-workspace-switch-holds-its-value-before-its-widgets-read`
- **files**: `src/utils/workspaceDefaults.js`
- [x] Implement: `toggleSeedOf()` (address on/off value, default, off value); `seedOf()` uses it for `style: "toggle"`
- [x] Test: `tests/utils/workspaceDefaults.spec.js`
- [x] Measure: pipelinq My Work, sandbox reference stack, before/after in the PR
