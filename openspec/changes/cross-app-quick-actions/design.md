# Design: cross-app-quick-actions

## Permission source

OpenRegister's `GET /apps/openregister/api/scopes?register=<r>&schema=<s>` answers the reader's effective actions per
register/schema pair (`{ isAdmin, scopes: [{ register, schema, actions: [...] }] }`), RBAC, denies and admin bypass
included. It is the one endpoint every app can ask, so the check needs no per-app endpoint. An administrator holds
every action. A pair the reader holds nothing on is absent from `scopes`.

`actionPermission.js` keeps one promise per `register|schema` for the page lifetime (the render check); a press asks
with `force` so a right withdrawn since the page drew is seen. A failed read counts as denied: the check exists to stop
a write, and an unknown answer must not let one through. The reason then says the permission could not be checked.

## Shape

```json
{
  "id": "note-on-case",
  "type": "open-form",
  "label": "Note on case {resolved.reference}",
  "register": "case-register",
  "schema": "note",
  "resolve": { "register": "case-register", "schema": "case", "filter": { "client": "@object.client", "status": "open" }, "unresolved": "hide" },
  "props": { "case": "@resolved.id", "body": "@object.summary" },
  "requires": true,
  "requiresReason": "You may not add notes to cases."
}
```

`requires` is `true` (the action's own `register`/`schema`, action `create`) or
`{ register, schema, action?: "create" | "read" | "update" | "delete" | "list", whenDenied?: "disable" | "hide" }`.

## Labels

`{resolved.<path>}` is filled after translation, so the catalogue key keeps its placeholder ("Note on case
{resolved.reference}") and translators keep the token. Before the record is looked up, or without one, the token is
removed and the surrounding whitespace collapsed.

## Alternatives

- A server-side "can-create" endpoint per app: every app would need one. `/api/scopes` exists and is generic.
- Checking only on press: the reader would see an enabled button that always refuses.
