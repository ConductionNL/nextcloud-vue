# CnWidgetGrid

`CnWidgetGrid` is the per-slot CSS grid renderer used internally by
`CnPageRenderer` when dispatching v2 manifest pages. It receives a flat
array of widget entries for a single slot (`body`, `sidebar`,
`header-actions`, `footer`, `modal`, `tab:*`, `section:*`) and lays them
out as a CSS grid.

## Import

```js
import { CnWidgetGrid } from '@conduction/nextcloud-vue'
```

## When you'd use it directly

Most consumers don't — `CnPageRenderer` mounts it automatically for
every slot present on a v2 manifest page. You'd use it directly only
when embedding manifest-driven content inside a custom non-page
container (e.g. a modal or a sidebar tab that lives outside the page
shell).

## Slot column counts

Per [ADR-036 Decision 2](https://github.com/ConductionNL/hydra/tree/main/openspec/architecture/adr-036-manifest-v2-renderer.md),
the number of columns is determined by the slot name:

| Slot | Columns |
| --- | --- |
| `body` | 12 |
| `header-actions` | 12 |
| `footer` | 12 |
| `modal` | 12 |
| `tab:*` | 12 |
| `section:*` | 12 |
| `sidebar` | 1 |

`gridWidth` values exceeding `gridColumns` are clamped with a
`console.warn`.

## Props

| Prop | Type | Description |
| --- | --- | --- |
| `widgets` | `Array` | Widget entries for this slot (from `page.widgets[]` filtered by `slot`). |
| `slotName` | `String` | Slot key (e.g. `"body"`, `"sidebar"`, `"tab:general"`). |
| `registry` | `Object` | Consumer registry from `CnAppRoot`. Normally injected via `cnRegistry`; passed as prop only for standalone use. |
| `host` | `''\|'nextcloud'\|'public'` | The host the grid renders under; empty falls back to the injected `cnHost` (default `nextcloud`). Under `public` only catalog entries registered `public: true` mount; any other key renders the inert placeholder and its code never runs. See [the public flag](./dashboard-widget-catalog.md#the-public-flag). |
| `columns` | `Number` | Explicit column-count override for this slot. `null` (default) resolves from the injected per-page `slotColumns` then the library default. |
| `editable` | `Boolean` | When `true`, the `body` slot renders a GridStack drag/resize grid (ADR-041 in-app edit mode) instead of the read-only CSS grid; geometry changes are written back to the widget entries and emitted via `@layout-change`. Other slots are unaffected. Default `false` keeps the read-only rendering for every consumer. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `layout-change` | `Array` | Emitted in editable body mode after a drag/resize, with the updated widget entries. |
| `select-object` | `object` | An object row in a related widget of this grid was clicked; payload is the raw object. On a manifest page [CnPageRenderer](./cn-page-renderer.md) opens its detail page. |

## Widget key resolution

Each entry's `widgetKey` is looked up in this order:

1. Built-in registry (`BUILT_IN_WIDGETS`) — covers `object-table`,
   `form-renderer`, `map-viewer`, `card-grid`, `data`, `metadata`,
   `integration`.
2. The consumer registry injected via `cnRegistry`.

Unknown widget keys are skipped with a `console.warn` so a stale
manifest doesn't blow up rendering of the rest of the slot.

## Detail-page object context

On a `type:"detail"` page, `CnPageRenderer` loads the page's object and
publishes it via the `cnDetailObjectContext` inject (a reactive
`{ value: { objectData, schema, objectType, objectId, register, store } }`
holder). `CnWidgetGrid` merges those fields **under** each widget's own
`props`, so object-detail widgets — `data` (`CnObjectDataWidget`),
`metadata` (`CnObjectMetadataWidget`), `file-manager`, … — receive the
loaded object **without the manifest authoring any per-widget `props`**.
Explicit `widget.props` still win on key collision, and the context is
ignored outside a detail page (the holder's `value` is `null`).

## Entry visibility (`visibleWhen`)

A widget entry may carry a top-level `visibleWhen`, the same condition shape the detail-page widget host reads. The read-only grid drops an entry whose condition does not hold against the detail record (with `@context.<name>` page rows). On a detail page a conditional entry stays hidden until the record has loaded.

Only locally decidable conditions (`field`, `appInstalled`, `readerGroups`, and `all`/`any` of those) gate here. A condition with an `endpoint` or `source` is not evaluated by the grid; the entry renders as before. The editable body (`editable: true`) shows every entry, so the layout editor can still place hidden ones.

```json
{ "id": "src-workspace-devices", "widgetKey": "record-list", "visibleWhen": { "field": "configuration.workspaceAdapter", "op": "in", "value": ["intune", "jamf-pro"] } }
```

## Spec

- REQ-MVR-004 (manifest-v2-renderer) — per-slot grid renderer
- ADR-036 Decision 2 — column-count convention
