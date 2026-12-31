# An index page lets the reader pick the register and schema it lists

## Why

OpenRegister's `tables` page lists the objects of a register and schema the reader picks. CnIndexPage only lists a register and schema fixed in the manifest, so the page is still the hand-written `SearchIndex` view (ConductionNL/openregister#21666, gap split into ConductionNL/nextcloud-vue#3868).

## What changes

- A manifest `type: "index"` page with `config.sourcePicker: true` mounts CnIndexSourcePage.
- CnIndexSourcePage draws CnRegisterSchemaSelect above a CnIndexPage of the picked register and schema, and a hint until both are picked.
- The pick is kept in the address as `?register=<slug>&schema=<slug>`. A new register drops the schema.
- The list is titled `<register> / <schema>` unless the page declares a title. Every other config key and slot goes to CnIndexPage.

## Impact

CnPageRenderer (one branch in `resolvedComponent`), a new CnIndexSourcePage, two l10n strings (en, nl). Pages without the flag are unchanged.
