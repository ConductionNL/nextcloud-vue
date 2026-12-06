# Tasks: screens-stage-bar-dates-parity

## Implementation Tasks

### Task 1: A bar date reads as the board draws it
- **spec_ref**: `openspec/changes/screens-stage-bar-dates-parity/specs/stage-bar-dates/spec.md#requirement-a-bar-date-reads-as-the-board-draws-it`
- **files**: `src/components/CnStagesWidget/CnStagesWidget.vue`, `l10n/nl.json`, `l10n/en.json`
- [x] Implement: `barDate()` with `formatBoardDate` and `since {date}` under the board look
- [x] Test: short form, since on the current step, text as written, no board look (`tests/components/CnStagesWidgetBarDates.spec.js`)

### Task 2: Live check
- [x] DqZaak on :8080 (not run: needs a release and the reached dates from the dossiq endpoint)
  - Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, OpenRegister main ba3ac234, dossiq development c8425a1c (+ dossiq#8465 for the dialog keys), nextcloud-vue 2.312.0-dev.23, user language nl, 1440x900: case 2026-4833 (Omgevingsvergunning) in its third status, the reached dates from dossiq's `/case-types/{id}/blueprint?case=` (`reachedAt`); the bars read "6 dec", "6 dec" and on the current step "sinds 6 dec" (`cn-stages-widget__bar-step--current`).
