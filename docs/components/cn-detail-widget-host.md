import GeneratedRef from './_generated/CnDetailWidgetHost.md'

# CnDetailWidgetHost

Renders one detail-page widget definition, with or without card chrome.

## Why it exists

This was a 230-line `v-if` chain inside [`CnDetailPage`](./cn-detail-page.md)'s grid slot. It moved out when a second surface needed it: [`CnTabsWidget`](./cn-tabs-widget.md) renders the same widget definitions inside tab panels, without the cards.

Two copies of "which renderer does this type get" is the kind of thing that drifts. A type added to one and not the other renders correctly on the page and blank in a tab, with nothing in the console either way. That is how 101 of hrmq's 236 detail widgets went missing once, when the dashboard catalog and `BUILT_IN_WIDGETS` were two near-disjoint vocabularies.

The pure decisions live in `utils/widgetDispatch.js`, which both surfaces import. This component is the markup that acts on them.

## The two chrome modes

`chrome="card"` is the detail-page grid: every widget gets a titled card, because ADR-062 rule 5 says every body widget carries chrome and its manifest title.

`chrome="bare"` is a tab panel. The strip already shows the title and draws the card, so a second title inside the panel reads as a heading nested in its own heading. Bare mode drops the wrapper and, for an integration leaf, renders the provider's `tab` (its bare content) rather than its `widget` (which draws its own card). That pairing is not new: `CnIntegrationWidget` already does exactly this inside its own panels.

## An app's own widget on a card surface

In card chrome outside a body grid cell (the side column, a tab stack), a widget from the app's `cnRegistry` whose entry asks for it with `chrome: "card"` (`cnRegistry['case-map'] = { component, chrome: 'card' }`) is drawn in the same titled card a catalog widget gets: the definition's `title` and `icon`, no Actions menu. Without it the widget is drawn as is, which suits a widget that draws its own card. A body grid cell draws its own card, so CnDetailPage passes `inGridCell` and the widget stays bare there.

A widget in that card, or a built-in card widget, fills the card's title row by emitting `header` with `{ note?, pill?, action?, actions?, link? }`: a note ("3 open"), a status pill and its actions, each `{ label, icon?, run }`, drawn after the title in order (`action` first). This is how the first card of a tab stack draws "Taak toevoegen" and "Alles tonen" beside its title (DqZaak). An action with `variant: "secondary"` is the card's outlined button (an `ariaLabel` names it more fully than a short label such as "Add"); give it `items: [{ label, run }]` in place of `run` and it opens a menu of those items (PqKlant Contactkanalen "Toevoegen").

## An app's own widget takes its props from the manifest

A widget whose type is an app registry entry takes `props` from its definition. A value is a literal, or a token: `@objectId`, `@object.<field>`, `@config.<key>` or `@content.<path>` (a key of the widget's own `content`). Only the props the component declares are passed. A token that does not resolve is left out, so the component's default holds. A widget that asks for `@objectId` mounts once the page has a record id. So an app maps the page onto its component in the manifest, not in a wrapper:

```json
{ "id": "client-relationships", "type": "ContactRelationshipsWidget", "title": "Relationships",
  "props": { "entityId": "@objectId", "entityType": "client", "entityName": "@object.name" } }
```

## How `content` reaches a catalog widget

A catalog widget gets its whole `content` as the `content` prop and, beside the object context, only the content keys it declares as props, as on a dashboard. A key it does not declare can never land on its root component. A widget with `inheritAttrs: false` keeps every key.

A chart reads `content.chartKind` as its `type`, the key the dashboard dispatcher reads, so the same chart config draws on a dashboard and on a detail page (`{ "type": "chart", "content": { "chartKind": "matrix", … } }`). An explicit `content.type` wins.

A built-in `data` widget reads its content keys by name: `include`, `exclude`, `overrides`, `columns`, `fixedColumns`, `collapsedFields`, `hideEmpty`, `footnote`, `fieldLook`, `editable` and `showExtendsFormFields`. With `showExtendsFormFields: true` it also draws, read only, the fields the schema's `x-openregister-extends-form` declarations add for this object, such as the fields a case type adds to a case.

## What bare mode deliberately does not strip

The `data` widget keeps its chrome in both modes. `CnWidgetWrapper` renders its actions inside the header, and `CnObjectDataWidget` puts its **Save** button there, so suppressing the header to remove a duplicate title would also remove the only way to commit an inline edit. A silently unsaveable form is worse than a doubled title.

## When the widget leans on another app

A widget definition may carry `requiredApp` — the id of another Nextcloud app it depends on, either because its data lives in that app's register or because its component comes from that app's integration leaf:

```json
{
  "id": "case-hours",
  "type": "stats-block",
  "title": "Hours booked",
  "requiredApp": "humaniq",
  "content": { "entries": [{ "register": "humaniq", "schema": "TimeEntry", "metric": "sum" }] }
}
```

When that app is absent the host renders the widget's **normal chrome plus a set-up state**, and issues no request.

It renders rather than hides on purpose. A hidden widget leaves a hole a reader cannot interpret; letting the query run is worse. dossiq's hours tile aggregated humaniq's register, and on every install without humaniq the request 404'd and the tile showed `0` — which is exactly what a real zero shows. It looked correct on every case in every such install.

`requiredApp` is read from the definition first and `content` second, so it can sit wherever the rest of that widget's config lives. It is declared rather than inferred from `content.register`, because a register slug is not always an app id and a widget can depend on an app without querying it.

Integration widgets (`type: "integration"`) already degrade this way through the registry's own `requiredApp`; this extends the same behaviour to every other widget type.

## An integration for another object

An integration widget shows the page's own object. To show another one, name it in `props`. The values may be record tokens: `@objectId` and `@object.<field>`, at any depth.

```json
{
  "id": "ticket-case-decisions",
  "type": "integration",
  "integrationId": "decidesk-decisions",
  "title": "On the linked case",
  "props": { "register": "@config.caseRegister", "schema": "@config.caseSchema", "objectId": "@object.caseReference" }
}
```

`@objectId` and `@object.<field>` read the record. `@config.<key>` reads the page's app config (the `appConfig` prop of `CnDetailPage`), so the app that owns the other object is looked up on the instance and never written into the manifest.

The widget is not mounted while a prop written as a token has no value: the record is still loading, it does not hold the field, or the app config does not hold the key. A ticket without a case therefore shows no second list, and neither does an instance with no app that keeps cases. A mount-mode leaf gets the named object as `integrationContext` too.

## Usage

```vue
<CnDetailWidgetHost
  :widget="def"
  chrome="bare"
  :object-id="id"
  :object="record"
  register="dossiq"
  schema="case" />
```

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `widget` | `Object` | required | The resolved widget definition: `{ id, type, title, icon, content }`, plus `integrationId` for `type: 'integration'`. |
| `chrome` | `String` | `'card'` | `'card'` for a titled `CnWidgetWrapper`, `'bare'` when the caller owns the title and the card. |
| `objectId` | `String \| Number` | `''` | The bound record's id. Present on the first render, unlike `object`. |
| `object` | `Object` | `null` | The loaded record, or null while it is still being fetched. |
| `objectType` | `String` | `''` | The resolved object-type slug. |
| `schemaObject` | `Object` | `null` | The resolved JSON Schema, needed by the `data` widget. |
| `register` | `String \| Object` | `''` | OpenRegister register slug of the surface. |
| `schema` | `String \| Object` | `''` | OpenRegister schema slug of the surface. |
| `store` | `Object` | `null` | The effective object store. |
| `surface` | `String` | `'detail-page'` | Rendering surface forwarded to integration widgets (AD-19). |
| `integrationContext` | `Object` | `null` | Object context forwarded to integration widgets. The surface derives this: see the note below. |
| `hideEmpty` | `Boolean` | `false` | Hide empty properties in the `data` widget. |
| `availableWidgets` | `Array` | `[]` | Every widget definition on the surface. Only a container type receives it; a leaf widget has no business knowing what else is on the page. |
| `showCardTitle` | `Boolean` | `null` | Whether a card widget draws the wrapper header. Null means decide from the definition. |
| `showHeaderLink` | `Boolean` | `false` | Whether a card draws its widget's manifest `headerLink` (on the definition, or `content.headerLink` / `viewAllRoute`) in its header when the renderer reports none. CnTabsWidget sets it on the cards after the first in a stack. |
| `cnRegistry` | `Object` | `{}` | The consumer's component registry, consulted before the built-in catalog so a custom type overrides a built-in. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `geo-saved` | `object` | The geo widget saved a geometry. |
| `open-integration` | `string` | The related widget asked to open an integration. |
| `select-object` | `object` | A related object was clicked in the related widget, or in a registry widget that nests a host of its own (a Tabs widget's Related tab); payload is the raw object (`@self` carries its register and schema). |

## Notes

- **`integrationContext` is derived by the surface, not here.** `CnDetailPage` falls back through its resolved sidebar config and `sidebarProps` before its own register/schema. Deriving from `register`/`schema` alone hands the widget two empty strings.
- **`showCardTitle` is a prop, not a computed.** The rule reads the layout item's `showTitle`, and only the surface holds the layout. Deriving it from the widget definition alone silently drops `showTitle: false`, which is the one way a consumer can stop a card printing its title twice.
- **The `cn-detail-page__card-fit` and `cn-detail-page__catalog-card` class names kept their old prefix** although the markup moved here. `src/css/detail-page.css` targets them and so may consumer CSS.
- **An unresolvable type renders nothing**, which is what `CnDetailPage` has always done at this point. Surfacing a placeholder would be more honest, but this is the slot fallback for every detail page in the fleet, so an app that declares a custom widget and omits its `#widget-<id>` slot would start showing a box where it shows nothing today.

## See also

- [`CnDetailPage`](./cn-detail-page.md), the card-mode surface
- [`CnTabsWidget`](./cn-tabs-widget.md), the bare-mode surface

<GeneratedRef />

## `showActions`

`showActions` (default `true`) is the surface's answer for the widget's overflow Actions menu when the definition does not say: a definition's own `showActions` boolean wins. CnDetailPage passes its `showWidgetActions`.
