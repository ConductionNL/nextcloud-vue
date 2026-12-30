# Tasks: screens-detail-labels-parity

## Implementation Tasks

### Task 1: Detail labels read in the user's language
- **spec_ref**: `openspec/changes/screens-detail-labels-parity/specs/detail-labels-board-look/spec.md#requirement-detail-labels-read-in-the-users-language`
- **files**: `src/components/CnTabsWidget/CnTabsWidget.vue`, `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `l10n/nl.json`, `l10n/en.json`
- [x] Implement: `tabLabel()` through `cnTranslate`; integration title through `translateLabel()`; catalogue entries; History reads Historie
- [x] Test: authored label, child title, untranslated label, board History tab (`tests/components/CnDetailLabelsBoardLook.spec.js`)

### Task 2: A side card takes its manifest title
- **spec_ref**: `openspec/changes/screens-detail-labels-parity/specs/detail-labels-board-look/spec.md#requirement-a-side-card-takes-its-manifest-title`
- **files**: `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`
- [x] Implement: `cardTitle` in `rendererProps` under the board look
- [x] Test: manifest title, translated title, untitled activity, content.title wins, no board look, bare panel, renderer without a title prop (`tests/components/CnDetailLabelsBoardLook.spec.js`)

### Task 3: Live check
- [x] Read DqZaak and PtAccount on :8080 after a release (not run: the apps run the released package)
  - DqZaak half done: Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, OpenRegister main ba3ac234, dossiq development c8425a1c (+ dossiq#8465 for the dialog keys), nextcloud-vue 2.312.0-dev.23, user language nl, 1440x900: the case tab strip reads Overzicht, Onderzoek, Indicatie, Overleg, Meer and the side cards Status, Toestemming in Dutch. PtAccount half open: blocked: portaliq development (6df4c07) locks nextcloud-vue 2.274.0, which predates this change; it runs once portaliq takes 2.312.0-dev.23 or later.
  - PtAccount half done: verified live 6 Dec 2026 (or-x2) on Nextcloud 34.0.6 + PostgreSQL 16.15, OpenRegister main, portaliq development built against @conduction/nextcloud-vue 2.312.0-dev.25 (portaliq itself still locks 2.274.0), Zuiddrecht example site, user language nl, 1440x900, account "Voorbeeld Klant (placeholder)": the side History card reads "Historie", the manifest title (was "Auditlogboek"), as the board PtAccount draws it; it reads the object's audit trail.
