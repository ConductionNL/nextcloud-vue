# Tasks: chart-reference-labels-by-key

### Task 1: A chart's reference group labels come from one read
- **spec_ref**: `openspec/changes/chart-reference-labels-by-key/specs/chart-widget/spec.md#requirement-a-charts-reference-group-labels-come-from-one-read`
- **files**: `src/utils/readRowsByIds.js`, `src/components/CnChartWidget/CnChartWidget.vue`
- [x] Implement: `readRowsByIds(register, schema, ids, keyField)`; `resolveGroupByLabels` passes `reference.keyField`
- [x] Test: `tests/components/CnChartWidgetLabelsOneRead.spec.js`
- [x] Measure: pipelinq Operational, sandbox reference stack, before/after in the PR
