# Tasks: nc-widget-v1-items

### Task 1: Ask v1 when v2 has no entry for the widget
- **spec_ref**: `openspec/changes/nc-widget-v1-items/specs/nc-widget-v1-items/spec.md#requirement-an-nc-widget-lists-the-items-of-a-widget-only-the-v1-items-api-serves`
- **files**: `src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue`
- [x] Implement: `fetchWidgetItems(version)`, v1 fallback in `loadApiItems()`
- [x] Test: `tests/components/CnNcWidgetWidget.spec.js` (v1-only, v2 single request, neither)
- [x] Live: launchpad kvk/Dashboard "Recente bestanden" lists recommended files once launchpad carries a release with this
  - Verified live 6 Dec 2026 (pipelinq overflow) on NC 34.0.6 + PostgreSQL 16, OpenRegister main e669b32a, dossiq development (kvk packages + kvk example set), launchpad development 6bcc4eb on nextcloud-vue 2.312.0-dev.27, launchpad kvk-boards seed, Dutch, 1440 wide: as esmee.vos with three uploaded files, v2 widget-items answers [] for recommendations and v1 answers the files; the card makes one v1 request (the widget declares itemApiVersions [1]) and lists "Openingstijden december.txt zojuist", "Telefoonscript KCC.md zojuist", "Readme.md zojuist", no "can only be shown on the dashboard" text.
