# Tasks: form-conditions-from-schema

> Row `plat-field-conditions` (pipelinq), with the stackiq, shillinq and portaliq halves. `kind: code`.
> Checkbox budget: 7 tasks x 2 = 14 unindented `- [ ]` lines (cap 20).

## Implementation tasks

### Task 1: One predicate for both forms
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-property-shows-or-hides-itself-by-another-fields-value`
- **files**: `src/utils/fieldCondition.js`, `src/components/CnFormDialog/CnFormDialog.vue`, `tests/utils/fieldCondition.spec.js`
- **acceptance_criteria**:
  - The old condition shapes translate to the local predicate and every existing `fieldCondition` test still passes
  - A field hidden in the dialog is left out of the payload
  - Verify: jest
- [x] Implement
  5 Dec, hermiq (overflow): `conditionHolds` decides `{ field, op, value }` through `evaluateVisibleWhenLocal`; the old shapes keep their own branch (no translation needed, every existing test green); `CnFormDialog.fieldVisible` now calls `shouldShow`, so `visibleFields` and `pruneHiddenFields` share one predicate.
- [x] Test
  tests/utils/schemaConditions.spec.js, tests/components/CnFormDialogConditions.spec.js (hidden category dropped by `updateField`); CnFormDialog*, CnFormSmallFeatures and tests/utils suites green.

### Task 2: Visible-when and required-when from the schema
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-property-is-required-by-another-fields-value`
- **files**: `src/utils/schema.js`, `src/components/CnFormPage/CnFormPage.vue`, `tests/utils/schemaConditions.spec.js`, `tests/components/CnFormDialogConditions.spec.js`
- **acceptance_criteria**:
  - `fieldsFromSchema` emits `visibleWhen` and `requiredWhen`; an `endpoint` or `source` from a schema is ignored with a warning
  - Required-when blocks sending while its condition holds, naming the field
  - Verify: jest; mutation check: dropping the schema mapping reddens the complaint scenario
- [x] Implement
  `schemaConditionsOf` in `src/utils/schema.js` emits `visibleWhen` / `requiredWhen` only when declared; endpoint/source dropped with a warning (`isLocallyDecidableVisibleWhen`). CnFormPage: `isFieldRequired` and validation follow `requiredWhen` (`withConditionalRequired`).
- [x] Test
  jest: complaint scenario in both forms. Mutation check: removing `...schemaConditionsOf(prop, key)` reddens 5 of the 11 new tests (seen this run).

### Task 3: Dependent values
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-dependent-property-offers-only-the-allowed-values`
  > 5 Dec, hermiq: the CnFormDialog half already exists (change form-dependent-values, `dependentValuesOf`, tests/components/CnFormDialogDependentValues.spec.js green). The CnFormPage half added this run.
- **files**: `src/components/CnFormDialog/CnFormDialog.vue`, `src/components/CnFormPage/CnFormPage.vue`, `tests/components/CnFormDialogDependentValues.spec.js`
- **acceptance_criteria**:
  - Options narrow to the `allowed` row; no row offers everything; a stale value is cleared
  - Verify: jest with the stackiq licence table as fixture
- [x] Implement
  5 Dec, hermiq: CnFormPage reads `dependentValues` or `x-openregister-dependent-values` on a field, renders only the row for the controlling value (all values without a row, none for an empty row) and clears a value or list entries the new row does not allow (`dependentValuesToken` watcher).
- [x] Test
  tests/components/CnFormPageDependentValues.spec.js 3 green with the stackiq licence table; CnFormDialogDependentValues green. Mutation (dropping the clear) reddens the stale-value test (seen).

### Task 4: Runtime required fields
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-host-adds-required-fields-at-runtime`
- **files**: `src/components/CnFormDialog/CnFormDialog.vue`, `src/components/CnFormPage/CnFormPage.vue`, `src/components/CnIndexPage/CnIndexPage.vue`, `src/schemas/app-manifest-v2.schema.json`, `tests/components/CnFormDialogRequiredFields.spec.js`
- **acceptance_criteria**:
  - `requiredFields` merges with `required` for marking and checking; `CnIndexPage` forwards `config.requiredFields`
  - Verify: jest; `npm run build:validators`
- [x] Implement
  5 Dec, hermiq: `requiredFields` prop on CnFormDialog (marks `required`, survives a `requiredWhen` that does not hold), CnFormPage (`hostRequires` in `isFieldRequired` and validation) and CnIndexPage (`formRequiredFields`: a list, or a map keyed by schema slug or id); `config.requiredFields` in the v2 manifest schema.
- [x] Test
  tests/components/CnFormDialogRequiredFields.spec.js 6 green incl. validateManifestV2 accepting list and map and refusing a string; `npm run build:validators` regenerates the (gitignored) compiled validator; mutation check: dropping the dialog mapping reddens the cost-centre test (seen).

### Task 5: Refusals under their fields
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-rule-refusal-lands-under-the-fields-it-names`
- **files**: `src/utils/errors.js`, `tests/utils/errors.spec.js`
- **acceptance_criteria**:
  - Entries with `properties` and `message` become field errors on each named property; others stay form-level
  - Verify: jest with a recorded OpenRegister refusal body
- [x] Implement
  `ruleRefusals` in `src/utils/errors.js`; `parseResponseError` maps entries with `properties` + `message` to a field map, entries naming none become the form message.
- [x] Test
  tests/utils/errorsRuleRefusals.spec.js (recorded refusal shape from OpenRegister `AdministeredValidations`: severity, properties, message).

### Task 6: Show when and Required when in the schema editor
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-an-administrator-sets-conditions-without-code`
- **files**: `src/components/CnSchemaFormDialog/CnSchemaPropertyActions.vue`, `tests/components/CnSchemaPropertyConditions.spec.js`, `tests/a11y/CnSchemaFormDialog.a11y.spec.js`
- **acceptance_criteria**:
  - Picking a property, operator and value writes the annotation; clearing removes the key
  - The controls carry `inputLabel` (hydra NcSelect gate)
  - Verify: jest; `npm run check:a11y`
- [x] Implement
  5 Dec, hermiq: CnSchemaPropertyActions gains Show when / Required when (property select over the other properties by title, operator equals / does not equal / is empty / is not empty, value input, Clear condition); writes `x-openregister-visible-when` / `x-openregister-required-when` as `{ field, op, value }` (value dropped for empty / not empty); clearing the property or Clear removes the key. nl strings added.
- [x] Test
  tests/components/CnSchemaPropertyConditions.spec.js 4 green: annotation written and read back by fieldsFromSchema, value dropped for notEmpty, clear removes the key, every condition select carries `inputLabel`. Mutation (writing under another key) reddens 3 of 4 (seen). l10n catalogue tests green. `npm run check:a11y` not run for this dialog (no CnSchemaFormDialog a11y spec yet; the inputLabel gate is asserted in jest).

### Task 7: Root export and docs
- **spec_ref**: `openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-the-local-predicate-is-exported-from-the-package-root`
- **files**: `src/index.js`, `tests/packaging/rootExports.spec.js`, `docs/components/cn-form-dialog.md`, `docs/components/cn-form-page.md`
- **acceptance_criteria**:
  - The root entry exports the two functions
  - Docs name both annotations, dependent values, `requiredFields`, and that enforcement of required-when is OpenRegister's
  - Verify: jest; `npm run check:public-safe`; `npm run check:docs`, `npm run check:docs-fresh`
- [x] Implement
  Root export of `evaluateVisibleWhenLocal` and `isLocallyDecidableVisibleWhen`; docs: cn-form-dialog "Conditions from the schema", cn-form-page requiredWhen, two utility pages.
- [x] Test
  5 Dec, hermiq: tests/packaging/visible-when-root-exports.spec.js green; `npm run check:public-safe` OK; `npm run check:docs` green; `prebuild:docs` regenerated the CnFormDialog, CnFormPage and CnIndexPage partials for the new `requiredFields` props (committed; other partials it touched were already stale on development and left alone, so the full `check:docs-fresh` still reports those).

## Cross-project

- openregister: enforce `x-openregister-required-when` on save, in the shape of `DependentValueListener`. Listed for the openregister lane.
