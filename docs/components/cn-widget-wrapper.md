import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnWidgetWrapper.md'

# CnWidgetWrapper

Container shell around a dashboard widget. Provides a header with icon and title, a scrollable content area, and an optional footer with action links. Accepts a `styleConfig` object for runtime style overrides (background, border, padding). Used internally by `CnDashboardPage` for all non-tile widgets.

## Try it

<Playground component="CnWidgetWrapper" />

## Usage

```vue
<!-- Basic wrapper -->
<CnWidgetWrapper title="My Cases" icon-url="/apps/myapp/img/icon.svg">
  <MyCasesChart :data="chartData" />
</CnWidgetWrapper>

<!-- Without header (borderless, flush — for self-contained card widgets) -->
<CnWidgetWrapper :show-title="false" :borderless="true">
  <CnStatsBlock :stats="kpis" />
</CnWidgetWrapper>

<!-- With NC widget object (used by CnDashboardPage internally) -->
<CnWidgetWrapper
  :title="widget.title"
  :icon-url="widget.iconUrl"
  :icon-class="widget.iconClass"
  :buttons="widget.buttons">
  <CnWidgetRenderer :widget="widget" />
</CnWidgetWrapper>

<!-- With custom footer and header actions -->
<CnWidgetWrapper title="Tasks">
  <template #actions>
    <NcButton type="tertiary" @click="refresh">Refresh</NcButton>
  </template>
  <TaskList :items="tasks" />
  <template #footer>
    <a href="/apps/tasks">View all</a>
  </template>
</CnWidgetWrapper>
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | `'Widget'` | Widget title shown in the header |
| `eyebrow` | String | `''` | A short muted line above the title ("Saldo per week" above "Prognose 13 weken"), through the host translate. On a dashboard it comes from the widget definition's `eyebrow` |
| `subtitle` | String | `''` | A muted line under the title ("Dit kwartaal, beslist binnen de termijn"), through the host translate. On a dashboard it comes from the widget definition's `subtitle` ; on a detail page the widget's `subtitle` may also be `[{ "when": <visibleWhen>, "text": "..." }]`, the first entry whose condition holds for the record and its `@context` rows (DqZaakDocumenten: only on a case type with `documentReview.enabled`) |
| `showTitle` | Boolean | `true` | Whether to render the header bar |
| `chrome` | String | `'default'` | Card chrome variant. `'default'` uses the library card chrome; `'nc-dashboard'` reproduces the native Nextcloud Dashboard panel (translucent background via `--color-main-background-blur`; no backdrop blur of its own, set `--cn-widget-backdrop-filter` to add one, `--border-radius-container-large` corners, no border/shadow, 16px header with a 20px/700 title and 32px leading icon, content inset 16px). `styleConfig` overrides still layer on top. |
| `showActions` | Boolean | `true` | Whether the header's overflow action menu (Refresh / Documentation / Request-a-feature + `#action-items`) renders. Set `false` for compact surfaces (e.g. a KPI tile) to drop the menu and free header width. |
| `borderless` | Boolean | `false` | Remove border and background — makes the wrapper transparent |
| `needsAction` | Boolean | `false` | The card holds something that needs the reader's action; adds `cn-widget-wrapper--needs-action`, the class a theme draws its attention mark on (the Conduction look's orange hex) |
| `flush` | Boolean | `false` | Remove content padding — lets content extend edge-to-edge |
| `chromeless` | Boolean | `false` | Draw no card at all: no border, no background, no content padding, no title row, no header divider. Use it wherever the surface around the widget already drew the card and named it, a tab panel above all. It implies `borderless` and `flush`, and it overrides `showTitle`, so one prop says the whole thing. Controls in the `actions` slot keep their header: a control is not chrome, and the Save button that commits an inline edit lives there. The wrapper element still renders, because `CnObjectDataWidget` measures its overflow against `.cn-widget-wrapper__content` and the library's table and detail-page CSS size their content areas through that node. |
| `iconUrl` | String | `null` | Image URL for the header icon |
| `iconClass` | String | `null` | CSS class for the header icon (e.g. Nextcloud icon class) |
| `titleIconPosition` | String | `'right'` | Position of the `title-icon` slot in the header: `'left'` places it before the title group; `'right'` places it after the actions |
| `titleIconColor` | String | `null` | CSS color value applied to the `title-icon` slot container (e.g. `'#e74c3c'`) |
| `buttons` | Array | `[]` | Footer button links: `[{ text, link }]` |
| `styleConfig` | Object | `{}` | Runtime style overrides: `{ backgroundColor?, borderStyle?, borderWidth?, borderColor?, borderRadius?, padding?: { top, right, bottom, left }, headerStyle?: { backgroundColor?, textColor? } }`. The optional `headerStyle` colours the header bar per-widget. `cssVars: { '--cn-*': value }` sets custom properties on this one widget: the wrapper's `--cn-widget-*` and the hooks of the widget inside it, such as `--cn-links-widget-badge-background` (other names, and values with `url(`, `;` or braces, are ignored). |
| `refreshing` | Boolean | `false` | When bound (e.g. `:refreshing="loading"` around the host's refetch), the Refresh item is disabled and shows a loading spinner for exactly as long as this stays `true` — so the spinner reflects the real refresh time. |
| `loading` | Boolean | `false` | The widget is loading its first content: the `placeholder` shape lies over the content area, the slot stays mounted but hidden, and the root carries `aria-busy="true"`. A refresh after the first load is `refreshing`, not `loading`. |
| `placeholder` | String \| Object | `'rows'` | The shape to wait in while `loading`: `rows`, `lines`, `block`, `tiles`, `counter`, `heading`, or `{ shape, count }`. Pass what [`resolveWidgetPlaceholder`](../utilities/resolve-widget-placeholder.md) returns. |

### Slots

| Slot | Description |
|------|-------------|
| default | Widget content rendered in the scrollable body area |
| `actions` | Buttons or controls in the header, drawn left of the ⋯ menu. It is the inline-edit exception (widget-chrome): a Save or Cancel that commits an edit in the card belongs here; every other widget action goes in the menu through `menuActions`, so the menu stays the only thing in the right corner. |
| `title-icon` | Extra icon element rendered in the header at the position controlled by `titleIconPosition` (left of title or right of actions) |
| `footer` | Custom footer content (replaces the `buttons` prop rendering) |

## Waiting in shape (`loading`, `placeholder`)

While a widget loads its first content, its host sets `loading` and passes the widget's declared shape. The wrapper draws [`CnWidgetPlaceholder`](./cn-widget-placeholder.md) over the content area instead of a spinner, keeps the slot mounted underneath (`visibility: hidden`, so a renderer that fetches on mount still fetches), and sets `aria-busy="true"`. When `loading` turns false the content shows in the same frame, without a size change. The wrapper speaks no status of its own: the page announces loading once.

```vue
<CnWidgetWrapper :title="widget.title" :loading="!loaded" :placeholder="resolveWidgetPlaceholder(widget, getWidgetTypeEntry(widget.type))">
  <MyRenderer @loaded="loaded = true" />
</CnWidgetWrapper>
```

## Built-in Actions menu

`CnWidgetWrapper` ships with a small overflow `…` menu in the header — the shared [`CnActionsMenu`](./cn-actions-menu.md) — containing up to three actions. Documentation and Request-a-feature are functional **without any host wiring** when the wrapper is mounted under `CnAppRoot`; **Refresh is shown only when something will handle it** (see below):

- **Refresh** — **shown only when it will do something.** `showRefresh` is tri-state: `true`/`false` force it on/off, and the default (`null`) is **auto** — the item renders only when a parent has attached an `@refresh` listener. This prevents dead buttons on widgets that can't refresh (e.g. a prop-driven `CnObjectDataWidget`) and on detail-page auto-body widgets where the page owns refresh. A widget that wants a manual Refresh while refreshing itself via the bus (no `@refresh` listener) can set `:show-refresh="true"` explicitly. When shown and clicked it emits `@refresh`, then (unless the host listener calls `event.preventDefault()`) emits on the `@nextcloud/event-bus` channel `cn:widget:refresh` with payload `{ widgetId, title }`.
- **Documentation** — rendered only when a `documentationUrl` is supplied. Opens the host-provided link in a new tab (`target="_blank"`, `rel="noopener noreferrer"`); no JS handler. Apps pass the URL from the widget configuration (`:documentation-url="widget.documentationUrl"`); customise the wording with `documentationLabel`.
- **Request a feature** — on by default; emits `@request-feature`, then (unless suppressed) opens the report dialog, which forwards to the forge's feature-request issue form with the `widget:<id>` surface as its English headline, built from the `CnAppRoot` injects. The host can override the default by binding `@request-feature` and calling `event.preventDefault()` to handle it themselves.

Force Refresh on/off per-instance with `:show-refresh="true"`/`:show-refresh="false"` (the legacy `hide-refresh` alias still opts out for back-compat); opt out of Request-a-feature with `:show-request-feature="false"` (the legacy `hide-request-feature` alias also still works). When everything is hidden — Refresh auto-hidden or opted out, Request-a-feature opted out, no `documentationUrl`, and no `#action-items` slot content — the overflow menu disappears entirely. To drop the entire actions area in one go — e.g. on a compact KPI tile whose only header affordance is a date chip — set `:show-actions="false"`.

Set `:widget-id` so the event-bus payload + modal surface tag are stable across renames; otherwise the wrapper falls back to a slugified `title`.

## Opting into Refresh

Because Refresh auto-hides unless a parent attaches an `@refresh` listener, opting in is the act of wiring one of the patterns below. A widget that refreshes itself purely via the bus (no `@refresh` listener — mode 3) must also pass `:show-refresh="true"` so the action renders.

A widget can opt in to Refresh in one of three ways. Pick whichever fits the widget's existing reactivity model — all three are first-class.

### 1. Ref-callable `refresh()` method (canonical)

The cleanest pattern: expose a method, let the host call it through the ref.

```vue
<template>
  <CnWidgetWrapper title="Outgoing calls" widget-id="outgoing-calls-daily">
    <CallsChart ref="chart" />
  </CnWidgetWrapper>
</template>

<script>
export default {
  // Inside CallsChart.vue:
  methods: {
    async refresh() {
      this.data = await this.$store.dispatch('callLogs/refetch')
    },
  },
}
</script>
```

The host listens via the event-bus channel and routes by id (see mode 3 below for the wiring), or the wrapper invokes the method directly when integrated.

### 2. Reactive `refreshTrigger` prop

Useful when the widget cannot easily expose a ref (e.g. async-loaded). The host increments a timestamp; the widget watches it.

```vue
<template>
  <CnWidgetWrapper title="Outgoing calls" widget-id="outgoing-calls-daily" :show-refresh="true">
    <CallsChart :refresh-trigger="callsRefreshTrigger" />
  </CnWidgetWrapper>
</template>

<script>
import { subscribe } from '@nextcloud/event-bus'
export default {
  data() {
    return { callsRefreshTrigger: 0 }
  },
  mounted() {
    subscribe('cn:widget:refresh', ({ widgetId }) => {
      if (widgetId === 'outgoing-calls-daily') {
        this.callsRefreshTrigger = Date.now()
      }
    })
  },
}
</script>
```

### 3. Event-bus subscription (direct)

The widget subscribes itself; no host plumbing needed.

```vue
<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
export default {
  props: { widgetId: { type: String, required: true } },
  mounted() {
    this._onRefresh = ({ widgetId }) => {
      if (widgetId === this.widgetId) this.refetch()
    }
    subscribe('cn:widget:refresh', this._onRefresh)
  },
  beforeDestroy() {
    unsubscribe('cn:widget:refresh', this._onRefresh)
  },
  methods: {
    async refetch() { /* ... */ },
  },
}
</script>
```

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnWidgetWrapper.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnWidgetWrapper/CnWidgetWrapper.vue) and update automatically whenever the component changes.

<GeneratedRef />

## Additional props & slots

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `specRef` | String | `''` | Accepted for backward compatibility with the removed in-product suggestion modal; no longer forwarded. |
| `documentationUrl` | String | `''` | When set, renders a **Documentation** item in the overflow menu that opens this link in a new tab. Empty hides it. |
| `documentationLabel` | String | `t('Documentation')` | Pre-translated label for the Documentation action. |
| `refreshLabel` | String | `t('Refresh')` | Pre-translated label for the Refresh action. |
| `requestFeatureLabel` | String | `t('Request a feature')` | Pre-translated label for the Request-a-feature action. |
| `interactive` | Boolean | `false` | Draws the shared hover and focus edge on the card (widget-chrome). A card with a header link, a clickable stat card or linked table rows gets it without this prop; set it for a widget whose body acts in another way. |
| `actionsMenuLabel` | String | `''` | Pre-translated aria-label / tooltip for the overflow `…` menu trigger, drawn as the icon alone so the card title keeps its room. Empty reads `"Actions for {title}"` (nl `"Acties voor {title}"`), or "Actions" for a card without a title. |

| Slot | Description |
|------|-------------|
| `title-meta` | Inline content rendered next to the title (e.g. the dashboard date-range chip). |

## Coloured header icon

Every widget's header icon is coloured — `titleIconVariant` defaults to `primary`, so no configuration is needed. A widget whose subject already carries a meaning names it instead: a Concepts list is `warning`, a Published list `success`, a Depublished list `error`. `titleIconColor` overrides the variant with an explicit CSS variable (never a literal hex — that would ignore the nldesign app's re-theming).

The colour is published once as `--cn-widget-icon-color` on the header and cascades to every icon under it.

## Actions menu props

| Prop | Type | Default | Description |
|---|---|---|---|
| `docsAnchor` | String | `''` | This widget's own section in the app's documentation, appended to the app-wide base so the Documentation entry deep-links to this widget rather than the docs homepage. Prefer it over `documentationUrl`. |
| `showDocumentation` | Boolean | `true` | Whether the Documentation entry renders. |
| `showReportBug` | Boolean | `true` | Whether the Report-a-bug entry renders. |
| `showConfigure` | Boolean | `false` | Whether the ⋯ menu offers "Customize widget"; emits `@configure` with `{ widgetId, title }`. |
| `menuActions` | Array | `[]` | The widget's own actions for the top of its ⋯ menu, resolved by the host from the manifest `menuActions` (`[{ key, label, icon, run }]`); drawn first, followed by one separator. `CnDashboardPage` resolves them per widget. |
| `showHide` | Boolean | `false` | Whether the ⋯ menu offers "Hide widget"; emits `@hide` with `{ widgetId, title }`. |
| `reportBugUrl` | String | `''` | Explicit bug-report target, a plain link; empty opens the report dialog for the app's own forge. |
| `titleIconVariant` | String | `'primary'` | Semantic header-icon colour (`primary`/`success`/`warning`/`error`/`info`/`neutral`). |

Request a feature / Report a bug / Documentation render on every widget.

## High contrast

`highContrast` (Boolean, default `false`) declares that this widget wants a high contrast treatment. The flag reaches the theme as `data-cn-high-contrast="true"` and a `cn-widget-wrapper--high-contrast` class.

The component picks no colour of its own (ADR-003). A theme that says nothing about the flag renders the widget unchanged, which is what makes the flag safe to declare on any widget.

```css
/* In the theme, not in the component. */
[data-cn-high-contrast='true'] {
  --color-border: var(--color-main-text);
}
```

## A card that folds to its header (`collapsible`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `collapsible` | `Boolean` | `false` | Draws a chevron in the header that folds the card to its header. In a manifest: `collapsible: true` on the widget definition (or its layout entry); CnDashboardPage passes it on. |
| `collapsed` | `Boolean` | `false` | Whether the card is folded. The host owns the state. Ignored without `collapsible`. |
| `collapseLabel` / `expandLabel` | `String` | `''` | The chevron's label; defaults to "Collapse \{title\}" / "Expand \{title\}". |

Event `toggle-collapse` carries the state asked for (`true` = fold). On a dashboard page that keeps a per-user layout (`userLayout` or `layoutPanel`), CnDashboardPage stores the fold with the user's layout (`collapsed: true` on the layout record), so the card is still folded after a reload; Back to default opens it again. Without a user layout the fold lasts for the visit. Give a collapsible widget `sizeToContent: true`, so the grid row shrinks with it.

## A side-card title (`titleTone`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `titleTone` | `String` | `''` | `side` titles the card as a side card in the board look: 15px, weight 600, muted. For a card in a page's right column (DqDagAfsluiten "Uw dag"). In a manifest: `titleTone: "side"` on the widget definition; CnDashboardPage and CnDetailWidgetHost pass it on. |

## Actions under a long title (`headerWrap`)

| Prop | Type | Default | Description |
|---|---|---|---|
| `headerWrap` | `Boolean` | `false` | Lets the header actions drop to a row of their own when the title and subtitle fill the header, instead of squeezing them. A widget definition sets it as `headerWrap: true` (DqZaaktypeOverzicht Rechten). |

## One row (`singleRow`)

| Prop | Type | Default | Description |
|---|---|---|---|
| `singleRow` | `Boolean` | `false` | Lays the card out as one wrapping row: the title group (icon, title, `title-meta`), then the body, then the header actions (header link, `actions` slot, menu) at the far end. The header band's padding and rule give way to one card padding. For a strip such as a team bar (kvk/LpStart: title, presence line, initials, "Ruud Hofstede is teamleider · weekstart ..."). Theme hooks: `--cn-widget-single-row-padding` (`18px 22px`), `--cn-widget-single-row-gap` (`16px`), `--cn-widget-single-row-body-offset` (`0`), `--cn-widget-single-row-title-grow` (`1`: the title group takes the free space, so the body sits next to the actions; `0`: the body follows the title group and the actions take the free space). |

## A text link in the header (`headerLink`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `headerLink` | `Object \| null` | `null` | One text link, centred at the foot of the card under a rule by default (widget-chrome: the header's right corner holds only the menu): `{ label, tab?, route?, params?, query?, href?, placement? }`. A `tab` opens that tab of the same page (a `#<tab>` anchor the tab strip follows), a `route` is a named router link (needs a router), an `href` a plain anchor. The label goes through the host translate function. With `placement: "title"` the link sits under the title instead, at the title's edge (DqDashboard "Alles bekijken"). With `placement: "actions"` it sits in the header's actions group, before the overflow menu; a link with a `lead` and no placement stays there too, because it is a line of header prose. `placement: "footer"` is the default (LpVandaag "Agenda openen"). In the header, `lead` is plain text drawn right before the link, through the same translate (kvk/LpStart "Ruud Hofstede is teamleider · " before "weekstart om 09:30 in kamer 3.08"). In a manifest: `headerLink` on the widget definition or its layout entry. |

```json
{ "id": "week", "type": "custom", "title": "Deadlines this week", "headerLink": { "label": "All deadlines", "route": "Cases", "query": { "due": "7d" } } }
```

A link to another tab of the same detail page (DqZaaktype: the side Historie card opens the Historie tab):

```json
{ "id": "history-side", "type": "audit-trail", "headerLink": { "label": "All history", "tab": "history" } }
```

Theme hooks: `--cn-widget-header-link-size` (14px), `--cn-widget-header-link-weight` (600).

## Buttons in the header (`headerActions`)

A widget definition on a detail page can declare buttons for its card's title row, the board's per-card actions ("Flow uitvoeren", "Notitie toevoegen", "Bewerken"):

```json
{
  "id": "case-flow-runs",
  "type": "flow-runs",
  "title": "Flows",
  "headerActions": [
    { "label": "Run flow", "icon": "Play", "action": { "type": "open-modal", "target": "CnActionDialog", "props": { "objectId": "@objectId" } } },
    { "label": "Edit", "variant": "primary", "visibleWhen": { "field": "status", "op": "neq", "value": "closed" }, "action": { "type": "navigate", "route": "CaseEdit", "params": { "id": "@objectId" } } }
  ]
}
```

| Key | Description |
|---|---|
| `label` | The button text, an i18n key. Required. |
| `icon` | A `CnIcon` name. |
| `variant` | `secondary` (default, outlined) or `primary`. |
| `visibleWhen` | A condition on the record. One the page cannot decide (it names an `endpoint` or a `source`) hides the button. |
| `action` | Any action the page's dispatcher takes (`navigate`, `open-modal`, `api-call`, a registered handler). `@objectId` and `@object.<field>` are resolved first. Required. |

Two actions belong to the detail page itself rather than to the dispatcher:

- `{ "type": "edit-record" }` opens the page's own record edit form, the one its Edit button opens (DqZaaktype "Termijnen" Bewerken). The button is left out where the page offers no Edit.
- `{ "type": "open-tab", "tab": "<tab id>" }` opens that tab of the page, through the same `#<tab>` anchor a `headerLink` with `tab` uses (DqZaaktypeOverzicht "Statussen" Bewerken opens the Statuses tab).

On a dashboard (CnDashboardPage) the same `headerActions` on a widget definition are drawn in that widget's card; the page resolves them and hands them to the card's `headerActions` prop. CnDetailWidgetHost resolves them and provides them to the card it puts the widget in. The outermost CnWidgetWrapper or CnDetailCard below it draws them, before its `actions` slot; a card inside that one does not draw them again. A title-less card gets a header for them. In a tab panel (bare), CnTabsWidget draws them in the panel's heading, or on a row of their own when the panel has no heading.

## Card notices

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `notices` | Array | `[]` | State banners drawn at the top of the card body; a detail host's provided notices come after these: each a `notice` content (`{ variant, role?, layout?, title?, text, actions?, dismissible?, visibleWhen? }`, see [CnCardNotices](./cn-card-notices.md)). A notice shows only while its `visibleWhen` holds against the record. |

The `#notice` slot replaces the drawn notices with your own markup. A notice's action button emits `notice-action` (`entry, notice`) and closing a dismissible notice emits `notice-dismiss` (`notice`).
