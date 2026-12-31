# A form page's choice field reads its options from an app endpoint

## Why

A form page's `enum` field takes static options only (`field.enum` or `field.options`). Some choices depend on the signed-in user, such as the organisations a user manages that have no guardrail policy yet (ConductionNL/hermiq#3008). Without endpoint options such a form stays a custom page.

## What changes

- An `enum` field may name `optionsEndpoint` (an `/apps/` path), with `optionsPath` (dot path of the list in the answer), `optionValue` and `optionLabel` (keys of each entry). CnFormPage reads it once when the page opens.
- An empty or failed answer leaves the field without options and a short note under it; the form still renders.
- `validateManifest` checks that the four keys are strings and that `optionsEndpoint` is an `/apps/` path.

Story: ConductionNL/nextcloud-vue#3889.
