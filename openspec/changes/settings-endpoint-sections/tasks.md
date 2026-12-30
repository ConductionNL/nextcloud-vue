## Tasks
- [x] Check first what `CnSettingsPage` and `CnSettingsSection` already do with endpoints (`CnSettingsFieldsSection` already read `url` and saved to `saveUrl`, and had posting actions)
- [x] Endpoint load and save (`endpoint`), reveal-once action with copy, switch with scope event (`cn:scope-change` and `scope-change`)
- [x] Manifest schema and validator accept `endpoint` and the `action`, `select`, `secret` field types; `CnSettingsPage` renders an endpoint section as a fields section (the manifest type declarations leave section bodies open, so no change there)
- [x] Docs page for the new options (`docs/components/cn-settings-page.md`)
- [x] Spec delta in `openspec/changes/settings-endpoint-sections/`
- [x] Unit tests, one per scenario
