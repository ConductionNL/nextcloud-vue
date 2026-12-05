# Tasks: batched-read-refusal-is-the-answer

### Task 1: A read the batch refuses for good is not sent again
- **spec_ref**: `openspec/changes/batched-read-refusal-is-the-answer/specs/object-list-reads/spec.md#requirement-a-read-the-batch-refuses-for-good-is-not-sent-again`
- **files**: `src/utils/batchedObjectReads.js`
- [x] Implement: `FINAL_REFUSALS`, `isFinalBatchAnswer()`, `refusalError()`; the adapter rejects (or honours `validateStatus`) instead of re-sending
- [x] Test: `tests/utils/batchedObjectReads.spec.js`
- [x] Measure: launchpad Today (frankendesk-boards, ines, decidiq absent), sandbox reference stack, before/after in the PR
