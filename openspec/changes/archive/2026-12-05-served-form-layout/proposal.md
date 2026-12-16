# Proposal: served-form-layout

## Why

dossiq's create form for a case asks buildiq which registration form the chosen case type opens with
(`buildiq-registration-form`; dossiq competitor-parity-2026-09 task 15.4). buildiq answers the fields in the order the
administrator arranged them, grouped by sections. CnFormDialog can already order fields and draw section headings from
`fieldOverrides`, but those are fixed when the action opens the dialog, and the layout depends on the case type the
handler picks inside it. There was no way to hand the dialog a layout that follows a field's value.

## What changes

- CnFormDialog takes `layoutFrom: { key, handler }`. Whenever the `key` field changes, `handler(value, formData)` is
  called (a function, or a registry handler by name) and its answer, a per-field overrides map, is laid over
  `fieldOverrides` key by key.
- Nothing chosen, a null answer, an unknown handler or a failed call leaves the form as `fieldOverrides` built it; a
  slower answer for an earlier value never replaces a later one.
- CnActionButtons passes an `open-form` action's `layoutFrom` to the dialog; the v2 manifest schema declares it.
- Generic: the library knows nothing of buildiq, case types or registration forms.
