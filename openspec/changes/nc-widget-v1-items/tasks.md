# Tasks: nc-widget-v1-items

### Task 1: Ask v1 when v2 has no entry for the widget
- **spec_ref**: `openspec/changes/nc-widget-v1-items/specs/nc-widget-v1-items/spec.md#requirement-an-nc-widget-lists-the-items-of-a-widget-only-the-v1-items-api-serves`
- **files**: `src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue`
- [x] Implement: `fetchWidgetItems(version)`, v1 fallback in `loadApiItems()`
- [x] Test: `tests/components/CnNcWidgetWidget.spec.js` (v1-only, v2 single request, neither)
- [ ] Live: launchpad kvk/Dashboard "Recente bestanden" lists recommended files once launchpad carries a release with this
