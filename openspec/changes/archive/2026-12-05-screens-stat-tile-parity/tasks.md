# Tasks: screens-stat-tile-parity

## Implementation Tasks

### Task 1: Stacked by default in the board look, no underline
- **spec_ref**: `openspec/changes/screens-stat-tile-parity/specs/dashboard-page/spec.md#requirement-the-board-kpi-tile-is-stacked-by-default`
- **files**: `src/components/CnStatWidget/CnStatWidget.vue`, `src/css/kpi-card.css`
- [x] Implement: `cardLayout` falls back to `stacked` in the board look; `a.cn-kpi-card--board` without underline
- [x] Test: stacked class and caption line in the board look; horizontal without it; explicit layout kept

### Task 2: The icon at the end of the label row
- **spec_ref**: `openspec/changes/screens-stat-tile-parity/specs/dashboard-page/spec.md#requirement-the-board-kpi-tile-can-carry-its-icon-at-the-end`
- **files**: `src/components/CnStatWidget/CnStatWidget.vue`, `src/css/kpi-card.css`
- [x] Implement: `content.iconPlacement: "end"`, the 32px circle, the state tone
- [x] Test: order in the label row, tone per variant and rule, value colour, no effect without the board look
- [x] Browser: compare the DqDashboard tiles on :8080 with the board (live NC34 + PG16, dossiq development on nextcloud-vue 2.312.0-dev.22, 5 Dec 2026): the five tiles are linked `a.cn-kpi-card--stacked.cn-kpi-card--board` without underline; in each label row the label comes first and a 32px circle last; Verlopen has the error tone and a red value, Afgehandeld deze maand the success tone and a green value, the others the primary tone; side by side with board DqDashboard the layout matches (labels and counts are the demo data).

### Task 3: Documentation
- **files**: `docs/components/cn-stat-widget.md`
- [x] Document `iconPlacement` and the board default layout
