---
kind: code
---

# Proposal: cross-app-quick-actions

## Summary

A contact-centre agent on a call wants to add things in another app without leaving the call: a note on the
caller's running case, a task for a colleague, a request of a given type. The fleet can already open a create form on
any register (`open-form` with `register`/`schema`) and post to any endpoint (`api-call`). Three things are missing:

1. **A permission check before the write.** An action that writes into another app's register is drawn and pressed
   without asking whether the reader may create there; the server refuses only after the form is filled in.
   `requires: { register, schema, action? }` (or `requires: true` on an `open-form`, which takes the action's own
   register and schema) asks OpenRegister's effective-scope endpoint (`/api/scopes`) whether the reader holds that
   action. Without it the action is drawn disabled with the reason, or hidden (`whenDenied: "hide"`). It asks again,
   uncached, when pressed, and a refusal then shows the reason and opens or posts nothing.
2. **`resolve` on an `open-form`.** The note belongs on the caller's running case, a record the page does not hold.
   `resolve` (until now `api-call` and `navigate` only) works on `open-form` too: `@resolved.<path>` fills the form's
   `props`, so the note's `case` is the looked-up case.
3. **The looked-up record in the label.** "Note on case HR-2026-0388": `{resolved.<path>}` in an action label is
   filled from the looked-up record after the label is translated.

Nothing names an app, a domain or a procedure: every write target is configuration.

## Scope

`utils/actionPermission.js` (new), `utils/actionResolve.js`, `CnActionButtons`, `$defs/action.requires` and the
`resolve` description in the v2 manifest schema (2.205.0), `docs/components/cn-action-buttons.md`, unit tests.

## Out of scope

The server still decides: OpenRegister's RBAC refuses a write the client let through. The check only spares the
reader a form they cannot save.
