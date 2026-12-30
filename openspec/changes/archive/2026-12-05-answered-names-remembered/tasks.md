# Tasks: answered-names-remembered

### Task 1: A name lookup the server answered is remembered even when it names the id
- **spec_ref**: `openspec/changes/answered-names-remembered/specs/data-display/spec.md#requirement-a-name-lookup-the-server-answered-is-remembered-even-when-it-names-the-id`
- **files**: `src/utils/rememberedNames.js`, `src/utils/userAutocomplete.js`, `src/utils/groupAutocomplete.js`
- [x] Implement: `markAnswered()` / `isAnswered()`; `rememberName(kind, id, label, serverAnswered)`; the user and group lookups mark the server's answers
- [x] Test: `tests/utils/rememberedNames.spec.js` (answered group/user kept, failed lookup asked again)
- [x] Measure: dossiq Cases warm loads, sandbox reference stack, before/after in the PR
