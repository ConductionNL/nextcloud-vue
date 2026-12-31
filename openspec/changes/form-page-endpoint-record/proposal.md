# A form page reads the record it edits from an app endpoint

## Why
Some settings records live behind an app's own controller, not in a register an index or detail page can read: hermiq's guardrail policy is one per organisation, with an instance default, and its controller checks the organisation-admin right. CnFormPage takes its starting values only as a static `initialValue`, so such a page stays a hand-written view (found converting hermiq's Guardrail policy page, ConductionNL/hermiq#3008).

## What changes
- CnFormPage gets `loadEndpoint`, `recordPath`, `createEndpoint` and `refusedText`. With `loadEndpoint` it GETs the record, opens the fields with it, PUTs it back to `submitEndpoint` with `{id}` filled, or POSTs a new one when there is none and edits the created record from then on. A refused load shows a message and no form.
- `validateManifest` checks the keys are strings and that a `loadEndpoint` has a `submitEndpoint`.

## Impact
`src/components/CnFormPage/CnFormPage.vue`, `src/utils/validateManifest.js`, `docs/components/cn-form-page.md`, two new test files. Forms without `loadEndpoint` behave as before.
