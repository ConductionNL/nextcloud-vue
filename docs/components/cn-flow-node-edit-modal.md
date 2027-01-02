---
sidebar_position: 48
---

# CnFlowNodeEditModal

Edit one flow step through a **real form**, not a JSON textarea.

The dialog renders one field per option the ENGINE declares for the step —
the catalogue's `configKeys` — plus any key already present on the node. Each
field's widget follows its value: switches for booleans, a number field for
numbers, a JSON area for structured values, and a method picker for `method`.
The step's catalogue description opens the dialog, so the author reads what
the step *does* right above the options it takes.

```vue
<!-- Hosted by CnFlowDetail; open it by naming the node: -->
useFlowStore().editingNodeId = node.id
```

## Opening it

- Double-click a node on the [`CnFlowDetail`](./cn-flow-detail.md) canvas.
- The **Edit step…** button on the selected step in [`CnFlowSidebar`](./cn-flow-sidebar.md).
- Programmatically: set `useFlowStore().editingNodeId`.

## Draft semantics

Edits land on a draft. **Done** commits it to the store (`setNodeConfigById`
+ `setNodeName`), **Cancel** discards it, **Remove step** deletes the node.
A step two or more connections lead into also gets a **Wait for all paths**
switch, committed through `setNodeJoin` (`join: true` on the node).
A field holding unparseable JSON disables Done and says so next to the field
— the step never receives a broken configuration.

## Declared forms render as real fields, selects as pickers

When a node declares its form (the catalogue's `configForm`:
`{key, label, type, help, required, optionsFrom, options}` — see openregister's
`IFlowNodeConfigForm`), the dialog uses the owner's translated labels and
help lines, maps `boolean`/`number`/`textarea` to their widgets, draws a
`list` field (a list of names) as a taggable multi-select and an `object`
field (a keyed structure) as the JSON area, so an UNSET key of either kind is
not a text box (emptying either removes the key), and renders
a `select` with `optionsFrom` as a picker fed by the URL the OWNING APP
declared — object names as labels, ids as values, never a bare uuid text
box. A stored value not among the loaded options is preserved as a
synthesised option, so an existing configuration is never blanked, and a
picker that fails to load degrades to the raw value with Advanced as the
fallback. `configForm` beats `configKeys` for order and widgets; keys only
`configKeys` names still render.

A `select` can also carry its choices in the form itself, for a short fixed
vocabulary with no endpoint of its own. `options` takes plain strings or
`{value, label}` pairs (`{id, label}` works too). The picker shows the label
and stores the value. A stored value outside the list stays visible, and the
field's `help` line sits under the picker.

```php
[
    'key' => 'messageCategory',
    'label' => $l->t('Message category'),
    'type' => 'select',
    'options' => [
        ['value' => 'service', 'label' => $l->t('Service message')],
        ['value' => 'marketing', 'label' => $l->t('Marketing')],
    ],
]
```

`CnRunNodeDialog`, the dialog behind the `run-node` action, reads the same `options`.

## An app can replace this dialog per node type

[`registerFlowNodeEditor`](../utilities/register-flow-node-editor.md) maps a
node type to a custom editor component — the real Synchronization dialog for
`synchronization-run`, the Mapping editor for `apply-mapping` — under the
same draft contract. This generic dialog is the fallback for every type
without one.

## Why the widgets are derived, and why Advanced exists

The catalogue publishes each step's id, name, description and `configKeys` —
but **no per-key schema**. A hand-written form per step type is exactly how
the previous builder ended up understanding four step types and silently
ignoring every other app's. Deriving the widget from the value works for
every step the engine has now and every one an app adds later — and the
collapsed **Advanced: edit as JSON** section keeps the whole document
editable, so nothing a node understands is ever out of reach. `$`-prefixed
keys are authoring annotations and live only there.
