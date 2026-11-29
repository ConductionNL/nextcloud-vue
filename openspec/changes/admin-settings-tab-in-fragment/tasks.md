# Tasks: admin-settings-tab-in-fragment

### Task 1: The admin shell can keep the open tab in the fragment
- **spec_ref**: `openspec/changes/admin-settings-tab-in-fragment/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-keep-the-open-tab-in-the-fragment`
- **files**: `src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue`, `docs/components/cn-admin-settings-shell.md`, `CHANGELOG.md`
- [x] Implement: `tabInFragment` prop, fragment read on mount, write on pick, `hashchange` follow
- [x] Test: `tests/components/CnAdminSettingsShellTabInFragment.spec.js`
- [x] Fix: an empty fragment (Back to the address the page was loaded on) opens the tab open on landing; found by stackiq's live admin-settings-tabs run (`#access`, then Back stayed on Access)
- [x] Test: `tests/components/CnAdminSettingsShellTabInFragment.spec.js` (Back from the first pick)
- [ ] Follow-up (launchpad): drop the fragment handling in `src/views/AdminRoot.vue` and pass `tabInFragment`
