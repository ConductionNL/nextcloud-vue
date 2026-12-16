# Tasks: task-inbox-counts-in-one-request

### Task 1: Inbox counts asked together go out as one request
- **spec_ref**: `openspec/changes/task-inbox-counts-in-one-request/specs/cn-tasks-entity-source/spec.md#requirement-inbox-counts-asked-together-go-out-as-one-request`
- **files**: `src/utils/batchedTaskCount.js`, `src/composables/useTaskInboxStore.js`, `src/composables/indexSources.js`
- [x] Implement: `batchedTaskCount()`; the inbox store's `countFor()` asks it first; the `tasks` source's `count` uses `countFor`
- [x] Test: `tests/utils/batchedTaskCount.spec.js`, `tests/composables/useTaskInboxStore.countFor.spec.js`
