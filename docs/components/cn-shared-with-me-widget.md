# CnSharedWithMeWidget

The objects other people shared with the reader, across every register: each with its name, what kind of record it is,
when it last changed and whether the reader may view or edit it. A row opens the object's own page.

It reads OpenRegister's `GET /apps/openregister/api/shared-with-me/objects`. OpenRegister reads every granted object
again as the reader, with RBAC and the organisation boundary on, so a grant in another organisation never shows up here.
The owner grants and revokes on the object's Shares tab (`CnObjectAccessTab`).

Registered in the dashboard catalogue as `type: "shared-with-me"` with the `share` icon (`ShareVariantOutline`). It
needs no configuration, so a user may add it to their own dashboard (`userAddable`); `CnSharedWithMeWidgetForm` sets the
row count and the empty line.

```json
{ "id": "shared", "type": "shared-with-me", "title": "Shared with me", "content": { "limit": 5 } }
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `Object` | `{}` | `{ limit?, emptyText?, objectUrl?, sampleRows? }`. `limit` (default 5, at most 50) is how many rows show; `objectUrl` is a path template with `{register}`, `{schema}` and `{id}` (default OpenRegister's object page); `sampleRows` draws those rows without reading. |
