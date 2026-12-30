# CnSectionsWidget

Several widgets in one place, each under its own heading. Registered under the `sections` widget type.

A tab strip binds one widget per tab, and a tab often holds more than one thing: a case's documents list and its folder, a portal's details form, house style and sign-in settings. Before this widget each app wrote a component that stacked its own panels (dossiq `CaseSectionsWidget`, portaliq `PortalSettings`). Now the manifest lists the sections.

Two looks:

- **Headed sections** (default): a heading per section and a 1px rule between sections, inside the tab panel (DqZaak's folded tabs).
- **Cards** (`cards: true`): one card per section, optionally in a main and a side column (`column: "side"`), 20px apart, the side column at most 418px (PtPortalInstellingen).
- **Card grid** (`cards: true, columns: 3`): the cards side by side, at most that many to a row and each at least 240px wide, 14px apart. On a dashboard this is a card of cards: the cell's title and subtitle above, `footnote` under it (DqDoorlooptijd "Naleving", four charts three to a row).

A single column of separate titled cards in a tab is also the tabs widget's own `widgetIds` stack (see [CnTabsWidget](./cn-tabs-widget.md)); use `sections` for headed sections, and for the two-column card grid a settings tab draws.

## Content shape

```json
{
  "id": "portal-settings",
  "type": "sections",
  "content": {
    "cards": true,
    "sections": [
      { "title": "Gegevens van de portal", "widgetId": "portal-details" },
      { "title": "Huisstijl", "widget": { "type": "PortalTheme" } },
      { "title": "Verkeer meten", "column": "side", "widgetId": "portal-traffic-settings" }
    ]
  }
}
```

| Key | Meaning |
|-----|---------|
| `sections[]` | `{ key?, title?, description?, column?, widget? \| widgetId? }`, in order. `label` is an alias of `title`. `widget` is any widget definition; `widgetId` names a sibling definition on the same surface. A section whose widget is missing or whose id names nothing is skipped (the id case with a console warning). |
| `sections[].column` | `main` (default) or `side`. One `side` section makes the layout two columns. |
| `cards` | One card per section (default `false`: headings and a rule). |
| `hideEmpty` | A section whose widget draws nothing shows no heading and takes no space (default `true`). Its widget stays mounted, so it can still fetch and fill later. |
| `columns` | Lay the sections out side by side, at most this many (2 to 4) to a row; a cell too narrow for 240px each wraps them onto more rows. Ignored when a section asks for the `side` column. |
| `footnote` | A line of muted 13px text under the sections. |
| `dividers` | `false` stacks the sections 8px apart with no rule between them, for a row of strips that each say one thing (a record's banners in a size-to-content cell). Default `true`. |

Titles and descriptions go through the host app's `cnTranslate`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `object` | `{}` | The configuration above. |
| `availableWidgets` | `object[]` | `[]` | Sibling widget definitions, for `widgetId` sections. The detail page and the tabs widget pass them (it is a container type). |
| `objectId` | `string\|number` | `''` | The bound record's id, forwarded to every child. |
| `objectData` | `object` | `null` | The loaded record, forwarded to every child. |
| `objectType` | `string` | `''` | The object-type slug, forwarded. |
| `schemaObject` | `object` | `null` | The JSON Schema, needed by a `data` child. |
| `register` | `string\|object` | `''` | Register slug of the surface. |
| `schema` | `string\|object` | `''` | Schema slug of the surface. |
| `store` | `object` | `null` | The object store, forwarded. |
| `surface` | `string` | `'detail-page'` | Rendering surface, forwarded. |
| `integrationContext` | `object` | `null` | Object context for integration children. |
| `cnRegistry` | `object` | `{}` | The app's component registry, for custom child types. |

## Notes

- Children render through `CnDetailWidgetHost` in bare mode, the dispatch a tab panel uses, so a child behaves here as it does in a tab.
- Stacked children share one cell, so an object list in a section renders every fetched row: the widget sets `content.fit: false` on a child that does not set `fit` itself.
- "Draws nothing" means no text (an empty state is text, so it counts as content) and no image, svg, canvas, table or form control.
- Each shown section is labelled by its heading (`aria-labelledby`).
- A section follows its widget's own `visibleWhen`: a condition on a field of the record drops the section while it does not hold, and `appInstalled: "<app>"` drops it while that app is not installed and enabled, with or without a record. So an integration leaf of an absent app (decidiq's decisions on an install without decidiq) is left out instead of saying "not available".
- The tabs widget now passes its sibling definitions to a panel's widget, so a `sections` widget inside a tab can use `widgetId`.
- Renderer only: no config form. The Add-widget picker offers it on detail pages only, but a manifest can place it on a dashboard, where it is handed the page's widget definitions for `widgetId` sections.
- In the board look a card grid's sections are small cards: a hairline edge, a 10px corner, 14px 16px of padding and the heading at 15px 700.

```json
{
  "id": "dt-compliance",
  "type": "sections",
  "title": "Compliance",
  "subtitle": "Within the norm per case type, the distribution, the SLA trend and the throughput",
  "content": {
    "cards": true,
    "columns": 3,
    "footnote": "Click a case type to see its cases.",
    "sections": [
      { "title": "Compliance by case type", "widgetId": "dt-charts" },
      { "title": "Processing time distribution", "widgetId": "dt-charts-distribution" },
      { "title": "Monthly SLA trend", "widgetId": "dt-charts-trend" },
      { "title": "Throughput", "widgetId": "dt-charts-throughput" }
    ]
  }
}
```
