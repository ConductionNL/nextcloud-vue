# Tasks: admin-settings-tab-in-fragment

### Task 1: The admin shell can keep the open tab in the fragment
- **spec_ref**: `openspec/changes/admin-settings-tab-in-fragment/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-keep-the-open-tab-in-the-fragment`
- **files**: `src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue`, `docs/components/cn-admin-settings-shell.md`, `CHANGELOG.md`
- [x] Implement: `tabInFragment` prop, fragment read on mount, write on pick, `hashchange` follow
- [x] Test: `tests/components/CnAdminSettingsShellTabInFragment.spec.js`
- [ ] Follow-up (launchpad): drop the fragment handling in `src/views/AdminRoot.vue` and pass `tabInFragment`
