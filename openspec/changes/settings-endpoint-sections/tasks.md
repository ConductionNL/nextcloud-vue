## Tasks
- [x] Check first what `CnSettingsPage` and `CnSettingsSection` already do with endpoints (`CnSettingsFieldsSection` already read `url` and saved to `saveUrl`, and had posting actions)
- [x] Endpoint load and save (`endpoint`), reveal-once action with copy, switch with scope event (`cn:scope-change` and `scope-change`)
- [ ] Manifest schema, validator and types: the v1 settings section field types (`boolean`, `number`, ...) do not name the CnSettingsFieldsSection kinds (`action`, `select`, `secret`), so a manifest cannot declare these sections yet
- [ ] Docs page for the new options
- [x] Spec delta in `openspec/changes/settings-endpoint-sections/`
- [x] Unit tests, one per scenario
