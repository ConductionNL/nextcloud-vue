# Form page field logic: consent gate, computed defaults, conflict override and a relation picker

## Why

Nine `type: "custom"` pages in filinq, pipelinq, planninq and shillinq hand-build create and edit forms because `CnFormPage` lacks a few field behaviours (ConductionNL/nextcloud-vue#3769). Options from another collection (`optionsFrom`), conditional visibility (`visibleWhen`) and repeated sub-objects (`form-page-sub-objects`) already exist. What is missing is a consent field that holds the submit, a starting value fetched from an endpoint, a way to resend after a 409 conflict, and a relation picker with autocomplete over another schema.

## What changes

- A field with `gate: true` holds the submit while it is visible and not ticked. The held button names the field's label, or its `gateMessage`.
- A field with `defaultFrom` (an endpoint) starts with the value that endpoint returns, unless the form already has a value for it.
- A form page with `onConflict: "confirm-override"` shows the server's conflict on a 409 answer and lets the user resend with the override flag.
- A relation field offers autocomplete over another schema's records.
- The v2 manifest schema, the validator and the types accept the new keys.

## Impact

`CnFormPage`, `src/schemas/app-manifest-v2.schema.json`, `src/utils/validateManifest.js`, `src/types/manifest.d.ts` and the CnFormPage docs. Every key is optional, so existing manifests render as before.
