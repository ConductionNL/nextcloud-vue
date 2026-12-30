Basic — widget card with title and content:

```vue
<div style="width: 320px; height: 200px; position: relative; border: 1px solid var(--color-border); border-radius: 8px; overflow: hidden;">
  <CnWidgetWrapper title="Recent activity" :show-title="true">
    <ul style="margin: 0; padding: 0 16px; list-style: none;">
      <li style="padding: 6px 0; border-bottom: 1px solid var(--color-border);">Object #001 created</li>
      <li style="padding: 6px 0; border-bottom: 1px solid var(--color-border);">Schema updated</li>
      <li style="padding: 6px 0;">User joined</li>
    </ul>
  </CnWidgetWrapper>
</div>
```

With an `eyebrow`, a short muted line above the title:

```vue
<div style="width: 320px; height: 160px; position: relative; border: 1px solid var(--color-border); border-radius: 8px; overflow: hidden;">
  <CnWidgetWrapper title="Forecast 13 weeks" eyebrow="Balance per week" :show-title="true">
    <p style="margin: 0; padding: 0 16px;">Week 41</p>
  </CnWidgetWrapper>
</div>
```

With footer buttons:

```vue
<div style="width: 320px; height: 220px; position: relative; border: 1px solid var(--color-border); border-radius: 8px; overflow: hidden;">
  <CnWidgetWrapper
    title="Open tasks"
    :show-title="true"
    :buttons="[
      { label: 'View all', link: '#' },
    ]">
    <div style="padding: 8px 0; color: var(--color-text-maxcontrast); font-size: 14px; text-align: center; margin-top: 24px;">
      3 tasks due today
    </div>
  </CnWidgetWrapper>
</div>
```

Borderless — for widgets embedded in a grid that supplies its own border:

```vue
<div style="width: 320px; height: 180px; background: var(--color-background-hover); border-radius: 8px; overflow: hidden;">
  <CnWidgetWrapper title="KPIs" :show-title="true" :borderless="true">
    <div style="padding: 16px; display: flex; gap: 24px; justify-content: center;">
      <div style="text-align: center;">
        <div style="font-size: 2rem; font-weight: bold; color: var(--color-primary-element);">42</div>
        <div style="font-size: 12px; color: var(--color-text-maxcontrast);">open</div>
      </div>
      <div style="text-align: center;">
        <div style="font-size: 2rem; font-weight: bold; color: var(--color-success);">284</div>
        <div style="font-size: 12px; color: var(--color-text-maxcontrast);">closed</div>
      </div>
    </div>
  </CnWidgetWrapper>
</div>
```

With `flush`, `iconUrl`, `iconClass`, `titleIconPosition`, `titleIconColor`, `styleConfig`, `title-icon`, and `actions` slots:

```vue
<template>
  <div style="width: 360px; height: 240px; overflow: hidden;">
    <CnWidgetWrapper
      title="My cases"
      icon-url="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z'/%3E%3C/svg%3E"
      icon-class=""
      :flush="true"
      title-icon-position="left"
      title-icon-color="var(--color-primary-element)"
      :style-config="{
        backgroundColor: 'var(--color-background-hover)',
        borderStyle: 'solid',
        borderWidth: 1,
        borderColor: 'var(--color-border)',
        borderRadius: 8,
      }">
      <template #title-icon>
        <span style="font-size: 18px;">🗂</span>
      </template>
      <template #actions>
        <NcButton type="tertiary" aria-label="Refresh" @click="refresh">
          <template #icon><span>↻</span></template>
        </NcButton>
      </template>
      <ul style="margin: 0; padding: 0; list-style: none;">
        <li style="padding: 10px 16px; border-bottom: 1px solid var(--color-border);">Case A — open</li>
        <li style="padding: 10px 16px; border-bottom: 1px solid var(--color-border);">Case B — pending</li>
        <li style="padding: 10px 16px;">Case C — closed</li>
      </ul>
    </CnWidgetWrapper>
  </div>
</template>
<script>
export default {
  methods: {
    refresh() {},
  },
}
</script>
```

## Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `flush` | Boolean | `false` | Remove content padding so content goes edge-to-edge |
| `chromeless` | Boolean | `false` | Draw no card at all: no border, no background, no content padding, no title row, no header divider. For a surface that already drew the card and named it, a tab panel above all. Implies `borderless` and `flush`, and overrides `showTitle`. Controls in the `actions` slot keep their header, because a control is not chrome. The wrapper element still renders: `CnObjectDataWidget` measures its overflow against `.cn-widget-wrapper__content`, and the table and detail-page CSS size their content areas through it. |
| `needsAction` | Boolean | `false` | The card holds something that needs the reader's action (a task past due, unread mail). Adds `cn-widget-wrapper--needs-action`, the class a theme draws its attention mark on (the Conduction look's orange hex). Purely visual: the card's content says what needs doing. |
| `chrome` | String | `'default'` | Card chrome variant — `'default'` (library card) or `'nc-dashboard'` (native Nextcloud Dashboard panel look) |
| `headerWrap` | Boolean | `false` | Let the header actions drop under a title block that fills the row, instead of squeezing the title |
| `singleRow` | Boolean | `false` | Lay the card out as one row: the title group, then the body, then the header actions (header link, menu). For a strip such as a team bar (widget `singleRow`). |
| `showActions` | Boolean | `true` | Whether the header's overflow action menu renders; set `false` on compact surfaces to free header width |
| `iconUrl` | String | `null` | URL of an image icon shown left of the title |
| `iconClass` | String | `null` | CSS class for a Nextcloud icon shown left of the title |
| `titleIconPosition` | String | `'right'` | Where to render the `title-icon` slot: `'left'` (before title) or `'right'` (after actions) |
| `titleIconColor` | String | `null` | CSS color applied to the `title-icon` slot container |
| `styleConfig` | Object | `{}` | Visual overrides: `{ backgroundColor, borderStyle, borderWidth, borderColor, borderRadius, padding: { top, right, bottom, left } }` |
| `collapsible` | Boolean | `false` | Draw a chevron in the header that folds the card to its header (`aria-expanded`, `aria-controls` on the body). Emits `toggle-collapse` with the state asked for; the host keeps the state. Manifest: `collapsible: true` on the widget definition. |
| `collapsed` | Boolean | `false` | Whether a `collapsible` card is folded: only its header shows, no body and no footer. Ignored without `collapsible`. |
| `collapseLabel` | String | `''` | Pre-translated chevron label on an open card; defaults to "Collapse {title}". |
| `expandLabel` | String | `''` | Pre-translated chevron label on a folded card; defaults to "Expand {title}". |

## Slots

| Slot | Description |
|------|-------------|
| *(default)* | Widget body content |
| `title-icon` | Icon or badge rendered inside the header at the position given by `titleIconPosition` |
| `actions` | Action buttons rendered in the header (right side, before the right title-icon) |
| `footer` | Custom footer content (replaces the auto-generated `buttons` links) |

## Action props & slots

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `hideRefresh` | Boolean | `false` | Hide the built-in Refresh action (legacy alias of `:show-refresh="false"`). |
| `hideRequestFeature` | Boolean | `false` | Hide the built-in Request-a-feature action (legacy alias of `:show-request-feature="false"`). |
| `showRefresh` | Boolean | `true` | Show the built-in Refresh action. |
| `showRequestFeature` | Boolean | `true` | Show the built-in Request-a-feature action. |
| `widgetId` | String | `''` | Stable widget id used in the `cn:widget:refresh` event-bus payload and the `surface: "widget:<id>"` feature-request context. |
| `specRef` | String | `''` | Optional `specRef` slug, forwarded to the Actions menu. Accepted for backward compatibility with the removed in-product suggestion modal; the forge issue form asks for its own context. |
| `refreshing` | Boolean | `false` | While true, the Refresh item is disabled and shows a loading spinner for as long as this stays true (host-driven, reflects the real refresh time). |
| `refreshLabel` | String | `t('Refresh')` | Pre-translated Refresh label. |
| `requestFeatureLabel` | String | `t('Request a feature')` | Pre-translated Request-a-feature label. |
| `actionsMenuLabel` | String | `t('Actions')` | Pre-translated overflow-menu trigger label. |

| `documentationUrl` | String | `''` | When set, adds a **Documentation** entry to the overflow menu that opens the link in a new tab. Empty hides it. |
| `documentationLabel` | String | `t('Documentation')` | Pre-translated Documentation entry label. |

| Slot | Description |
|------|-------------|
| `title-meta` | Inline content next to the title (e.g. the date-range chip). |
| `action-items` | Extra `NcActionButton`-family items appended inside the overflow menu, after the built-in Refresh / Documentation / Request-a-feature group. |

## Coloured header icon

Every widget's header icon is coloured. `titleIconVariant` defaults to `primary` (the theme colour), so this needs no configuration; a widget whose subject already carries a meaning names it instead.

| Prop | Type | Default | Description |
|---|---|---|---|
| `titleIconVariant` | String | `'primary'` | Semantic colour for the header icon: `primary`, `success`, `warning`, `error`, `info`, `neutral`. A Concepts list is `warning`, a Published list `success`, a Depublished list `error`. |
| `titleIconColor` | String | `null` | Explicit colour, overriding the variant. Must be a CSS variable or theme token — never a literal hex, which would ignore the nldesign app's re-theming. |

The colour is published once as `--cn-widget-icon-color` on the header, so it cascades to the icon-class span, the `title-icon` slot's content, and any SVG inside it — the icon and the decoration beside it cannot end up different colours.

## Actions menu

| Prop | Type | Default | Description |
|---|---|---|---|
| `docsAnchor` | String | `''` | This widget's own section in the app's documentation. Appended to the app-wide documentation base to build the menu's Documentation deep-link. Prefer this over `documentationUrl`. |
| `showDocumentation` | Boolean | `true` | Whether the Documentation entry renders. |
| `showReportBug` | Boolean | `true` | Whether the Report-a-bug entry renders. |
| `showConfigure` | Boolean | `false` | Whether the ⋯ menu offers "Customize widget"; emits `@configure` with `{ widgetId, title }`. |
| `menuActions` | Array | `[]` | The widget's own actions for the top of its ⋯ menu, resolved by the host from the manifest `menuActions` (`[{ key, label, icon, run }]`); drawn first, followed by one separator. `CnDashboardPage` resolves them per widget. |
| `showHide` | Boolean | `false` | Whether the ⋯ menu offers "Hide widget"; emits `@hide` with `{ widgetId, title }`. |
| `interactive` | Boolean | `false` | Draws the shared hover and focus edge on the card (widget-chrome). A card with a header link, a clickable stat card or linked table rows gets it without this prop. |
| `reportBugUrl` | String | `''` | Explicit bug-report target. Empty builds a new-issue deep-link on the app's own forge. |

Request a feature / Report a bug / Documentation render on every widget; the shared menu resolves their targets itself.

## High contrast

`high-contrast` declares that this widget wants a high contrast treatment. The flag reaches the theme; the component picks no colour. See [the reference page](../../../docs/components/cn-widget-wrapper.md#high-contrast).

### A side-card title (`titleTone`)

`titleTone: 'side'` titles the card as a side card in the board look: 15px, weight 600, muted, for a card in a page's right column. In a manifest it is `titleTone: "side"` on the widget definition.

### A text link in the header (`headerLink`)

`headerLink` (`{ label, route?, params?, query?, href? }`) draws one text link in the header before the overflow menu, such as "All deadlines".

Subtitle: `subtitle` is a muted line under the title, the counterpart of `eyebrow` above it:

```vue
<CnWidgetWrapper title="Op tijd beslist per zaaktype" subtitle="Dit kwartaal, beslist binnen de termijn">
  <p>…</p>
</CnWidgetWrapper>
```

### Header buttons from a host (`headerActions`)

`headerActions` takes resolved buttons, `[{ key, label, icon, variant, run }]`, for the title row. A host that draws several cards and so cannot provide them per card passes them as this prop (CnDashboardPage, from each widget's manifest `headerActions`). A list a detail host provides wins over the prop.

## Card notices

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `notices` | Array | `[]` | State banners drawn at the top of the card body; a detail host's provided notices come after these: each a `notice` content (`{ variant, role?, layout?, title?, text, actions?, dismissible?, visibleWhen? }`, see [CnCardNotices](../../../docs/components/cn-card-notices.md)). A notice shows only while its `visibleWhen` holds against the record. |

The `#notice` slot replaces the drawn notices with your own markup. A notice's action button emits `notice-action` (`entry, notice`) and closing a dismissible notice emits `notice-dismiss` (`notice`).

Loading, waiting in the widget's declared shape:

```vue
<div style="width: 320px; height: 220px; position: relative; border: 1px solid var(--color-border); border-radius: 8px; overflow: hidden;">
  <CnWidgetWrapper title="My cases" :show-title="true" :loading="true" placeholder="rows">
    <p style="margin: 0; padding: 0 16px;">Loaded content</p>
  </CnWidgetWrapper>
</div>
```
