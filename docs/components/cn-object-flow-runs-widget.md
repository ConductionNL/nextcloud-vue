# CnObjectFlowRunsWidget

The flow runs that changed one object, read from the flow attribution on the object's own audit rows. Runs are listed newest first. Each shows its flow, its status, the nodes in which it changed the object and when, and links to OpenRegister's run page. A run that retention removed stays listed, without a link. The widget renders nothing when no run changed the object.

Place it as a detail-page section:

```json
"config": { "bodyWidgets": [{ "type": "object-flow-runs" }] }
```

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `content` | Object | `{}` | Placement content: `{ title?, apiBase? }`. `title` replaces the heading. `apiBase` defaults to `/apps/openregister`. |
| `objectId` | String \| Number | `null` | The page's object id. |
| `objectData` | Object | `null` | The page's object, read for `@self.register` and `@self.schema`. |

When the widget sits in a detail-page section, the section's context gives the object id, register and schema, and the props are the fallback.
