# Tasks: screens-active-filter-line-parity

> The Active line and Filter badge for quick filters, named values, end-of-month tokens (ADR-032 `kind: code`).

## Implementation tasks

### Task 1: Quick filters on the Active line and the badge
- **spec_ref**: `openspec/changes/screens-active-filter-line-parity/specs/active-filter-line-board-look/spec.md#requirement-a-quick-filter-with-an-active-label-joins-the-active-line`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `tests/components/CnIndexActiveFilterLine.spec.js`
- **acceptance_criteria**:
  - A selected tab with `activeLabel` gives a translated chip; without it, none
  - Remove and Clear all go back to the default tab, or to none when the default is named
  - Nothing changes without the board look
- [x] Implement
- [x] Test

### Task 2: Named values on the Active line
- **spec_ref**: `openspec/changes/screens-active-filter-line-parity/specs/active-filter-line-board-look/spec.md#requirement-an-active-chip-names-the-value-not-its-id`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `tests/components/CnIndexActiveFilterLine.spec.js`
- **acceptance_criteria**:
  - Reference label, facet label, `oneOf` title, raw value, in that order
  - A reference filter without a reference column joins the label batch
- [x] Implement
- [x] Test

### Task 3: `@monthEnd` and `@nextMonthStart`
- **spec_ref**: `openspec/changes/screens-active-filter-line-parity/specs/active-filter-line-board-look/spec.md#requirement-the-filter-vocabulary-names-the-end-of-the-month`
- **files**: `src/utils/resolveFilterTokens.js`, `src/utils/sentinelTokens.js`, `src/schemas/app-manifest-v2.schema.json`, `tests/components/CnIndexActiveFilterLine.spec.js`, `tests/schemas/filterTokens.spec.js`
- **acceptance_criteria**:
  - Both resolve in local time, across February and the year end
  - The schema pattern and the vocabulary pattern stay byte equal (schema 2.81.0)
- [x] Implement
- [x] Test

### Task 4: Browser check against PqLeads
- **spec_ref**: `openspec/changes/screens-active-filter-line-parity/specs/active-filter-line-board-look/spec.md#requirement-a-quick-filter-with-an-active-label-joins-the-active-line`
- **files**: `e2e/harness`
- **acceptance_criteria**:
  - The line and badge read as PqLeads in a browser
- [x] Implement — pipelinq draws the board's chip from its default pipeline filter (`defaultFilters: { pipeline: '@config.defaultPipeline?' }`, LeadList.vue), a removable filter the Active line names by the pipeline's title; its Open tab needs no `activeLabel`. Browser check: pipelinq#4664 `tests/e2e/leads-active-filter-line.spec.ts`.
- [x] Test — 5 Dec 2026, Nextcloud 34 + PostgreSQL 16.15, OpenRegister main aa547996, pipelinq development 21c57c0b (nextcloud-vue 2.312.0-dev.7), demo seed, in Dutch: the line reads "Actief: Pijplijn: [Demo] Sales pipeline ×, Alles wissen", the Filter badge 1 (`aria-label="1 actief"`); removing the chip clears the line, Alles wissen and the badge. Spec passed 2 of 2 runs.
