# CnPropertyAccessEditor

Who may see and who may change one field. A table of groups with a Read and a Change switch per group, with Everyone (`public`, also without signing in) and Signed-in users (`authenticated`) on top. It edits a schema property's `authorization` block in the shape OpenRegister's `PropertyRbacHandler` reads.

## Usage

```vue
<CnPropertyAccessEditor
  v-model="property.authorization"
  :groups="userGroups"
  :required="schema.required.includes(key)"
  :schema-authorization="schema.authorization" />
```

Ticking Read and Change for `hr` writes:

```json
{ "read": [{ "group": "hr" }], "update": [{ "group": "hr" }] }
```

## Behaviour

- An action without ticks has no rule, so the object's own rules decide it. When nothing is left the editor emits `null`, so the property carries no `authorization` block.
- A rule with a `match` condition depends on the object. The editor never writes one and never drops one: such rules are listed read-only with a note that they are edited as JSON, and every emit keeps them, as it keeps any other action the block names (`create`, `delete`).
- With `required`, it warns when a group that may create objects of the schema may not change the field: that group can never save a new object. The creators are the schema's `create` rules, or every signed-in user when the schema names none. A conditional update rule counts as letting its group in. It warns and does not refuse, because an app may fill the field with a default or a calculation.
- The server stays the gate: this is an editor for the rule, not the check.

Two helpers are exported from the component module for hosts that need the same answer without the table: `creatorGroups(schemaAuthorization)` and `lockedCreatorGroups(authorization, schemaAuthorization)`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `modelValue` | Object | `null` | The property's `authorization` block, or null when it has none |
| `groups` | Array | `[]` | The Nextcloud groups to offer, `{ id, name }` (`displayname` is read too); `admin` is left out |
| `required` | Boolean | `false` | Whether the property is required; turns on the creator warning |
| `schemaAuthorization` | Object | `null` | The schema's own `authorization` block; its `create` rules name the creators |
| `disabled` | Boolean | `false` | Show the table without letting it be changed |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `update:modelValue` | `object \| null` | The new `authorization` block, or null when it names nothing |
