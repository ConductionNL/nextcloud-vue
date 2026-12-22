## Why

A form field's `optionsFrom` reads a select's options from a source, so an app
can offer a value list in the order an administrator chose (OpenCatalogi change
`woo-value-list-curation`, REQ-WVL-002: the Woo information categories). The
edit dialog honours it. The data widget's inline picker does not: it builds its
options from the schema's `enum`, so the same field offers the administrator's
order in the dialog and the schema's order inline, and shows the stored code
(`infocat002`) where the source has a name.

## What Changes

- `CnObjectDataWidget` reads each field's `optionsFrom` (from the schema's
  `x-options-from` or the `overrides` entry) once, through `loadOptionsFrom`.
- The inline select offers those options in the source's order; the enum is
  the fallback when the source fails or gives nothing.
- The displayed value uses the source's label for the stored value.

## Impact

- Affected specs: `form-dialog` (one added requirement).
- Affected code: `src/components/CnObjectDataWidget/CnObjectDataWidget.vue`.
