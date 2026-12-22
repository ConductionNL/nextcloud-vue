# Tasks: screens-form-override-labels-parity

## Implementation Tasks

### Task 1: Override text reads in the user's language
- **spec_ref**: `openspec/changes/screens-form-override-labels-parity/specs/form-override-labels/spec.md#requirement-override-text-reads-in-the-users-language`
- **files**: `src/utils/schema.js`, `l10n/nl.json`, `l10n/en.json`
- [x] Implement: `translateOverrideText` after the override merge; `optional` reads "niet verplicht"
- [x] Test: label, description, placeholder translated; no translate; unknown text; other keys; catalogue entry (`tests/utils/fieldsFromSchemaOverrideText.spec.js`)

### Task 2: Live check
- [x] Open the new case form on :8080 after a release (not run: the apps run the released package)
  - Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, OpenRegister main ba3ac234, dossiq development c8425a1c (+ dossiq#8465 for the dialog keys), nextcloud-vue 2.312.0-dev.23, user language nl, 1440x900: dossiq Alle zaken, Nieuwe zaak: every override label and description reads Dutch ("Verwijzing naar het zaaktype", "Omschrijving (niet verplicht)", "Toegewezen aan (niet verplicht)" ... "Aanvrager (niet verplicht)").
