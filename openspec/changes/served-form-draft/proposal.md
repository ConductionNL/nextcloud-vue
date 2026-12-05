# Proposal: served-form-draft

## Why

dossiq's create form for a case asks buildiq which registration form the chosen case type opens with
(`buildiq-registration-form`; dossiq competitor-parity-2026-09 task 15.4). Beside the form, buildiq answers the calling
person's own drafts for it: answers they left half-filled. CnFormDialog offers a draft this browser kept, but there was
no way to offer one kept elsewhere, and which draft applies depends on the case type picked inside the dialog.

## What changes

- CnFormDialog takes `draftFrom: { key, handler }`. Whenever the `key` field changes on a create form,
  `handler(value, formData)` is called (a function, or a registry handler by name) and its answer `{ values, updated }`
  is offered in the existing draft note, with Restore and Discard. It is never applied by itself.
- A draft this browser kept is offered first. Discard on a served draft only hides it; the library never deletes it.
- Nothing chosen, a null answer, empty values, an unknown handler or a failed call offers nothing; a slower answer for an
  earlier value never replaces a later one. An edit form never asks.
- CnActionButtons passes an `open-form` action's `draftFrom` to the dialog; the v2 manifest schema declares it (2.228.0).
- Generic: the library knows nothing of buildiq, case types or registration forms.
