# Tasks: related-record-read-once

### Task 1: A related record is read once per page open
- **spec_ref**: `openspec/changes/related-record-read-once/specs/data-widget/spec.md#requirement-a-related-record-is-read-once-per-page-open`
- [x] Implement
- [x] Test

### Task 2: A facts source read by id shares the read (round 3)
- **spec_ref**: `openspec/changes/related-record-read-once/specs/data-widget/spec.md#requirement-a-related-record-is-read-once-per-page-open`
- [x] Implement
  - `CnFactsWidget.readSource()`: a `source` with register, schema and id and no query reads through `readRelatedOnce`, keyed `register/schema/id`; a page refresh (`force`) reads past it. Query and url sources keep their own read.
- [x] Test
  - `tests/components/CnFactsWidgetSourceReadOnce.spec.js` (red on main for the shared-read cases); `tests/setup.js` forgets the shared reads before each test.

