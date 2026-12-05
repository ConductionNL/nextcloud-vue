# Tasks: screens-dashboard-i18n

## Implementation Tasks

### Task 1: Preset labels
- **spec_ref**: `openspec/changes/screens-dashboard-i18n/specs/dashboard-page/spec.md#requirement-date-range-preset-labels-are-translated`
- **files**: `src/components/CnDateRangePicker/CnDateRangePicker.vue`, `src/components/CnDashboardPage/CnDashboardPage.vue`, `l10n/en.json`, `l10n/nl.json`
- [x] Implement: `translatePresetLabel`, `effectivePresets`, `presetOptions`, catalogue entries
- [x] Test: library, app and unknown labels; picker options; dashboard presets

### Task 2: Chart labels
- **spec_ref**: `openspec/changes/screens-dashboard-i18n/specs/dashboard-page/spec.md#requirement-chart-view-labels-and-series-names-are-translated`
- **files**: `src/components/CnChartWidget/CnChartWidget.vue`
- [x] Implement: `hostTranslate`, `plottedSeries`, the view pill label
- [x] Test: translated pill and series, view filter on the written name
- [x] Browser: PqVerkoopoverzicht on :8080 — 5 Dec 2026, Nextcloud 34 + PostgreSQL 16.15, OpenRegister main aa547996, pipelinq development 21c57c0b (nextcloud-vue 2.312.0-dev.7), demo seed, Dutch admin, 1440px: the period group reads Afgelopen 7 dagen, Afgelopen 30 dagen, Afgelopen 90 dagen (selected), Afgelopen 365 dagen, and the subtitle "Afgelopen 90 dagen · vergeleken met de 90 dagen ervoor"; no English preset label anywhere on the page; the chart reads "Omzet per maand" / "Gewonnen deals" (one series, so no legend or view pill is drawn). The same pass found the requires-app placeholder in English, fixed in #2954.
