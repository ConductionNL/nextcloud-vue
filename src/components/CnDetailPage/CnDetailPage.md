CnDetailPage is the generic detail/overview page with stats, cards, and flexible content slots.

Full example with header, stats, and data card:

```vue
<template>
  <div style="height: 500px; overflow: auto; background: var(--color-main-background); border: 1px solid var(--color-border); border-radius: 8px;">
    <CnDetailPage
      :object="contact"
      :schema="schema"
      :loading="false"
      title="Jane Smith"
      description="Active contact">
      <template #header-actions>
        <NcButton @click="last = 'edit'">Edit</NcButton>
      </template>
      <template #default>
        <CnDetailCard title="Contact information">
          <CnDetailGrid :items="[
            { label: 'Email', value: contact.email },
            { label: 'Phone', value: contact.phone },
            { label: 'Company', value: contact.company },
            { label: 'Status', value: contact.status },
          ]" layout="horizontal" />
        </CnDetailCard>
      </template>
      <template #sidebar>
        <CnObjectMetadataWidget
          :object-data="contact"
          :include="['id', 'created', 'updated']" />
      </template>
    </CnDetailPage>
  </div>
</template>
<script>
export default {
  data() {
    return {
      last: '',
      contact: {
        id: 1,
        uuid: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        email: 'jane@example.com',
        phone: '+31 6 12 34 56 78',
        company: 'Acme Corp',
        status: 'active',
        created: '2024-01-10T09:00:00Z',
        updated: '2024-03-15T14:30:00Z',
      },
      schema: {
        properties: {
          email: { type: 'string', title: 'Email' },
          phone: { type: 'string', title: 'Phone' },
          company: { type: 'string', title: 'Company' },
          status: { type: 'string', title: 'Status', enum: ['active', 'inactive'] },
        },
      },
    }
  },
}
</script>
```

With icon, subtitle, and stats table:

```vue
<template>
  <div style="height: 400px; overflow: auto; background: var(--color-main-background); border: 1px solid var(--color-border); border-radius: 8px;">
    <CnDetailPage
      title="Register Overview"
      description="Statistics and schema details"
      icon="DatabaseOutline"
      :icon-size="32"
      :stats-title="'Register statistics'"
      :stats-columns="[
        { key: 'type', label: 'Type' },
        { key: 'total', label: 'Total' },
        { key: 'size', label: 'Size' },
      ]"
      :stats-rows="[
        { type: 'Objects', total: 150, size: '2.4 MB' },
        { type: 'Files', total: 42, size: '1.1 MB' },
      ]"
      :max-width="'960px'"
      :loading="isLoading">
      <div style="padding: 16px; color: var(--color-text-light);">Chart placeholder</div>
    </CnDetailPage>
  </div>
</template>
<script>
export default {
  data() {
    return { isLoading: false }
  },
}
</script>
```

With error state and retry:

```vue
<template>
  <div style="height: 300px; overflow: auto; background: var(--color-main-background); border: 1px solid var(--color-border); border-radius: 8px;">
    <CnDetailPage
      title="Schema details"
      :error="hasError"
      error-message="Failed to load schema"
      :on-retry="loadSchema"
      retry-label="Try again">
      <template #error>
        <div>Custom error layout</div>
      </template>
      <template #actions>
        <NcButton @click="editSchema">Edit</NcButton>
      </template>
    </CnDetailPage>
  </div>
</template>
<script>
export default {
  data() {
    return { hasError: true }
  },
  methods: {
    loadSchema() { this.hasError = false },
    editSchema() {},
  },
}
</script>
```

With empty state and loading label:

```vue
<template>
  <div style="height: 300px; overflow: auto; background: var(--color-main-background); border: 1px solid var(--color-border); border-radius: 8px;">
    <CnDetailPage
      title="Audit log"
      :empty="noData"
      empty-label="No audit entries yet"
      loading-label="Fetching audit log..."
      :loading="fetching" />
  </div>
</template>
<script>
export default {
  data() {
    return { noData: true, fetching: false }
  },
}
</script>
```

With sidebar integration:

```vue
<template>
  <div style="height: 300px; overflow: auto; background: var(--color-main-background); border: 1px solid var(--color-border); border-radius: 8px;">
    <CnDetailPage
      title="Lead detail"
      :sidebar="true"
      :sidebar-open="true"
      object-type="pipelinq-lead"
      :object-id="lead.id"
      subtitle="Assigned to Jane"
      :sidebar-props="{ register: 'leads', schema: 'lead', hiddenTabs: ['tasks'] }" />
  </div>
</template>
<script>
export default {
  data() {
    return { lead: { id: 42 } }
  },
}
</script>
```

## Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `icon` | String | `''` | Optional MDI icon name rendered in the header via `CnIcon` |
| `actionsFrom` | String | `''` | `openregister` offers in the header's Actions every action OpenRegister lists for the record (`GET /api/objects/{register}/{schema}/{id}/actions`) whose `surfaces` hold `header` or `detail-menu`. An action with inputs opens a dialog over its input schema, an unavailable one is disabled with the server's reason, and actions the reader may not run are absent. |
| `actionsInclude` | Array | `[]` | The action keys `actionsFrom` offers, in this order; empty offers all. |
| `offlineTakeAlong` | Boolean | `false` | The manifest takes this page's register and schema along (`offline.takeAlong`; `CnPageRenderer` sets it). Offline, the page opens the record from the device with "You are offline. Downloaded at 08:14.", disables Edit and every menu action with "Not available offline.", and says when the copy expired. False: the offline database is never opened. See [Offline manifest](../../../docs/integrations/offline-manifest.md). |
| `iconSize` | Number | `28` | Icon size in pixels |
| `gridFloat` | Boolean | `true` | GridStack's `float` for the body grid (manifest `config.gridFloat`). False packs widgets upward, so a size-to-content widget ends at its content (DqHandhaving). |
| `loadingLabel` | String | `'Loading...'` | Message shown below the spinner during loading |
| `band` | Array | `[]` | A row of widgets across the whole page, above the body and the side column (manifest `config.band`). Each entry is a widget id from `widgets`, a widget definition, or `{ widgetId, span, chrome }`: `span` is the entry's share of the row in twelfths (default 12), and `chrome` is `card` or `bare` (a banner defaults to bare). Each entry follows its `visibleWhen`. |
| `bandDensity` | String | `''` | The band's density (manifest `config.bandDensity`). `compact` (board look) keeps 12px between tiles and 20px between rows, lets a tile shrink to 120px and draws a stacked stat as a small white tile (13px label over a 20px value), as boards PqKlant and PqOrganisatie draw their figures. |
| `recordLastChange` | Boolean | `false` | Read who changed the record last (as `headerMetaLastChange` does) for the widgets on the page: a facts card reads it as `_lastChange.userName` / `_lastChange.created` (DqContact "Historie"). |
| `cardButtons` (`card-buttons`) | String | `'compact'` | How tall the labelled buttons in the page's card title rows stand in the board look: `compact` (34px, setting and case-type pages) or `regular` (the 40px control height, the case page's tab cards: DqZaakContact "Live gesprek"). Manifest `config.cardButtons`. |
| `pageFilters` | Array | `[]` | Page-level filters (manifest `config.pageFilters`), as on a dashboard: each writes its choice into the page's workspace context, which the widgets read through `@page.<key>` / `@workspace.<key>`. Drawn in the band, above its widgets (PtPortal "Periode"). |
| `sidebarOpen` | Boolean | `true` | Whether the sidebar starts expanded |
| `objectType` | String | `''` | Registered object type slug for the sidebar |
| `objectId` | String\|Number | `''` | Object ID to display in the sidebar |
| `subtitle` | String | `''` | Subtitle shown in the sidebar header |
| `sidebarProps` | Object | `{}` | Extra sidebar configuration (`register`, `schema`, `hiddenTabs`, `title`, `subtitle`) |
| `sidebarTabs` (`sidebar-tabs`) | Array | `[]` | Manifest-driven sidebar-tab descriptors published to the host's `objectSidebarState.tabs`. The hoisted `CnObjectSidebar` (mounted at `NcContent` level by `CnAppRoot` per ADR-017) renders them; the page itself only publishes. Each descriptor mirrors a `pages[].sidebar.tabs[]` entry (`{ id, label, component, props?, integrationKey? }`). When empty, the page emits no tabs and the host falls back to its own discovery (integration registry / schema-derived). |
| `hideEmpty` (`hide-empty`) | Boolean | `false` | Hide valueless fields on the auto-rendered `CnObjectDataWidget` instead of showing them with an em dash. Set from the manifest as `config.hideEmpty` for a **discriminated supertype** — one schema holding several variants (e.g. a `ticket` holding request / complaint / contactmoment), where each object only carries the fields its own variant uses. A widget declaring its own `content.hideEmpty` wins over this page-level default. |
| data-widget `content.editable` | Boolean | `true` | Whether a `type: "data"` widget's auto-rendered `CnObjectDataWidget` exposes its built-in inline edit (the pencil → schema-driven `CnFormDialog`). Set `editable: false` in the widget's `content` to suppress it — e.g. when the page already offers a richer bespoke edit modal via a `headerAction`/`#form-dialog`, so the object is edited in exactly one place. Mirrors the `object-geo` widget's existing `editable` key. |
| `error` | Boolean | `false` | Whether the page is in an error state |
| `errorMessage` | String | `'An error occurred'` | Error message shown in the error state |
| `onRetry` | Function | `null` | Callback for the retry button; when `null` no retry button is shown |
| `retryLabel` | String | `'Retry'` | Label for the retry button |
| `empty` | Boolean | `false` | Whether there is no data to show |
| `emptyLabel` | String | `'No data available'` | Message shown in the empty state |
| `statsTitle` | String | `''` | Title shown above the statistics table |
| `statsColumns` | Array | `[]` | Column definitions for the stats table: `{ key, label, align? }` |
| `statsRows` | Array | `[]` | Row data for the stats table; set `indent: true` for sub-row styling |
| `maxWidth` | String | `'1200px'` | Maximum width of the page content area |
| `columnOpts` | Object \| null | responsive table | **Responsive reflow for the body grid**, measured against the **grid's own width** rather than the window's — so a page rendered in a narrow container (a split pane beside a list) reflows even though the viewport is wide. Defaults to a single threshold — the authored **12 columns above 1000px, one stacked column at or below it** (`columnMax: 12`). There are deliberately no steps in between: `moveScale` rescales the authored geometry, so an intermediate count puts widgets at fractional positions nobody placed (a `gridWidth: 3` tile becomes 1 of 4), which reads as a broken page rather than a narrow one. 1000px is where a `gridWidth: 3` side panel drops under 250px — below its own title. Pass `null` for a fixed 12-column grid at every size. Note this is **not** `getDashboardColumnOpts()`, which sets `breakpointForWindow: true` and so cannot see a narrow container. |
| `subscribe` | Boolean | `true` | When `true` and `objectStore` is provided, auto-subscribes to live updates for `objectType` + `objectId` via `useObjectSubscription`, and renders `CnLockedBanner` when a remote pessimistic lock is active. |
| `objectStore` | Object | `null` | Pinia store instance (typically `useObjectStore()`). Required for `subscribe` to take effect. |
| `sidebarTabs` | Array | `[]` | Tab definitions forwarded to the host App's `CnObjectSidebar` via the injected `objectSidebarState`. Each entry follows the `CnObjectSidebar` tab shape (`{ id, label, icon?, widgets?, component?, order? }`). When empty (default), the sidebar falls back to its own default tab set. The actual `<CnObjectSidebar>` is rendered at `NcContent` level by `CnAppRoot` (ADR-017 — external sidebar pattern); this page only publishes the tabs. |
| `appConfig` (`app-config`) | Object | `{}` | App configuration map provided to descendants on `cnAppConfig` so declarative widget/section config can resolve `@config.<key>` tokens (e.g. a stat widget's reporting currency). A manifest renderer typically seeds it from `loadState(appId, 'config', {})`; empty leaves every token to fall back to its literal default. |
| `createRoute` (`create-route`) | String | `''` | Vue-router route NAME to navigate to after a create-form save (the create archetype: a `type:"detail"` page whose route carries no `:id`). The created object's id is passed as the `id` route param. When empty (the default) the page navigates back in history after a successful create instead. See `isCreateMode`. |
| `createForm` (`create-form`) | String | `'auto'` | Whether this page renders its OWN create form dialog (the create archetype, ADR-062). `'auto'` keeps the heuristic — schema-bound, no object id, and no body of its own (no default slot, no grid layout). `'never'` never renders it: use when the body already owns data entry (e.g. a `CnObjectDataWidget` or a registry component supplies the form), which is what stops two form dialogs stacking on one page. `'always'` renders it even when the page has a body. Either way the dialog is the generic, schema-driven `CnFormDialog`, so it follows the same OpenRegister/schema form rules (`required`, `readOnly`, `enum`/`$ref`, `condition`/`visibleWhen`, min/max/pattern). Set from the manifest as `config.createForm`. |
| `includeFields` (`include-fields`) | Array | `null` | Fields the create and edit forms ask for, in this order. `null` asks for every property the schema declares. Same three keys as `CnIndexPage`, so one manifest describes the record's form wherever it opens rather than the list page and the detail page each carrying their own. |
| `excludeFields` (`exclude-fields`) | Array | `[]` | Fields the create and edit forms never ask for. Applied after `includeFields`. |
| `fieldOverrides` (`field-overrides`) | Object | `{}` | Per-field widget / label overrides for the create and edit forms, keyed by field name. Forwarded to `CnFormDialog`. |
| `sideColumnOrder` | String | `'board'` | Board look: the side column's order (manifest `config.sideColumnOrder`). `board` puts a notice first and the History card last; `declared` keeps the order of `sideColumn`. A list the record picks (`sideColumnFrom`) keeps its own order either way. |
| `headerActionsBelow` | Boolean | `false` | The header buttons on a row of their own under the title (manifest `config.headerActionsBelow`), instead of beside it. |
| `headerActionsBelowWhen` | Object \| null | `null` | Put the header buttons under the title only for the records this local `visibleWhen` holds for (manifest `config.headerActionsBelowWhen`). `null` leaves it to `headerActionsBelow`. |
| `breadcrumbPlacement` | String | `'row2'` | Where the board look draws the breadcrumb (manifest `config.breadcrumbPlacement`): `'row2'` in the header's second row beside the pills, as DqZaak draws it, or `'above'` on a line of its own above the header, as the KVK detail boards draw it. The Nextcloud look always draws it above. |
| `headerLine` | String \| Array | `''` | A line under the record's name filled from the record (manifest `config.headerLine`): a template like `headerMeta`'s, or `[{ when?, text }]` where the first entry whose local `visibleWhen` holds (or that has no `when`) gives the template. Nothing is drawn when no entry holds or no token has a value. |
| `headerTile` | Object | `null` | `{ icon, when? }` (manifest `config.headerTile`): a 64px tile with that icon beside the record's name, as kvk/DqCompany draws the company's building. Colours: `--cn-detail-header-tile-background`, `--cn-detail-header-tile-color`. |
| `headerStateWhen` | Array | `[]` | `[{ when, state }]` (manifest `config.headerStateWhen`): every entry whose local `visibleWhen` holds adds `cn-detail-page__header--state-<state>` to the header and the name to its `data-header-state`, so a theme can draw, say, a late case's top line red. |
| `headerMetaWhen` | Array | `[]` | `[{ when, text }]` (manifest `config.headerMetaWhen`): the first entry whose local `visibleWhen` holds for the record replaces `headerMeta`; none leaves it. |

## Each view arranged per user

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `userLayout` | Boolean | `false` | **Deprecated** (layout belongs to Buildiq; removed after this release). Let the user arrange each of the page's `views` for themselves. The header shows **Arrange view** next to the view switch; **Done** stores the arrangement per view and user (a user preference, mirrored in the browser), **Reset view** returns the chosen view to its manifest layout. The manifest `layout` is never changed. See [the guide](../../../docs/components/cn-detail-page.md#each-view-arranged-per-user-userlayout). |

## Slots

| Slot | Description |
|------|-------------|
| `header` | Replace the left header block (icon + title + description). Scope: `{ title, description, icon, iconSize }` |
| `translation-badge` | Replace the default `CnTranslatedBadge` rendered when the resolved object was translated from another language. Scope: `{ object }` (the resolved object) |
| `icon` | Replace the icon inside the default header |
| `actions` | Action buttons rendered in the right-hand header area |
| `error` | Custom error state content (replaces default `NcEmptyContent`) |
| `empty` | Custom empty state content |
| `stats-header` | Content above the stats table (replaces the default `statsTitle` heading) |
| `stats-rows` | Custom `<tr>` rows inside the stats table body |
| `sections` | Additional content below the main content area |
| `footer` | Footer content rendered below the body |
| `form-dialog` | Replace the built-in create/edit form dialog. Scope: `{ show, item, schema, confirm, close }` — the same slot name and the same scope as `CnIndexPage`'s `form-dialog`, so one replacement component serves both pages. Covers both of this page's dialogs: `item` is the record when editing and `null` (or the route prefill) in create mode. See [Replacing the form dialog](#replacing-the-form-dialog). |
| `widget-{widgetId}` | Widget slot in grid layout mode. Scope: `{ item, widget, objectId, object, objectData, objectType, register, schema }`. A `type: "custom"` widget is mounted by `CnPageRenderer` as `<component v-bind="slotProps" />`, so this scope *is* the widget's prop set — declare `objectId` (and any of the rest) on the component and it arrives. `objectId` comes from the route-fed prop, so it is set on the first render; `object` / `objectData` are `null` until the record's fetch resolves. |

## Replacing the form dialog

`CnDetailPage` renders its create and edit forms with the generic,
schema-driven `CnFormDialog`, and the schema comes from the register. When an
app needs the form to show something the stored schema does not carry, it
replaces the dialog through the `#form-dialog` slot.

This is the same slot name and the same scope as `CnIndexPage`'s
`form-dialog`, on purpose: a replacement written for one page works on the
other unchanged, and there is one contract to learn rather than two.

### Transforming the schema

The common case is not a different dialog but a different *schema*: a picker
whose vocabulary lives in stored configuration rather than in a schema `enum`.
Render the built-in `CnFormDialog` inside the slot and hand it a transformed
copy of the schema.

```vue
<template>
  <CnDetailPage
    title="Decision"
    register="decidiq"
    schema="decision"
    :object-id="id"
    :object-store="store"
    show-edit-action>
    <template #form-dialog="{ show, item, schema, confirm, close }">
      <CnFormDialog
        v-if="show"
        ref="dialog"
        :schema="withDecisionTypes(schema)"
        :item="item"
        @confirm="onConfirm"
        @close="close" />
    </template>
  </CnDetailPage>
</template>

<script>
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

export default {
  data() {
    return { decisionTypes: [], confirmFn: null }
  },
  async created() {
    // Decision types are stored configuration, not a schema enum, so the
    // schema's enum is deliberately empty and the vocabulary is fetched.
    const { data } = await axios.get(generateUrl('/apps/decidiq/api/v1/decision-types'))
    this.decisionTypes = data.results || []
  },
  methods: {
    // Splice the runtime vocabulary into the enum. Return a COPY: the schema
    // handed to the slot is the store's, and mutating it would change every
    // other surface reading the same schema.
    withDecisionTypes(schema) {
      if (!schema || !schema.properties || !schema.properties.decisionType) return schema
      return {
        ...schema,
        properties: {
          ...schema.properties,
          decisionType: {
            ...schema.properties.decisionType,
            enum: this.decisionTypes.map((t) => t.id),
            'x-enumLabels': this.decisionTypes.map((t) => t.label),
          },
        },
      }
    },
  },
}
</script>
```

### Saving

Call the `confirm` from the slot scope rather than saving in the replacement.
It runs the page's own persistence path, so a create or edit made in the
replacement behaves exactly like one made in the built-in dialog: the same
duplicate-id refusal, the same store-then-axios fallback, the same `created` /
`edited` events, and the same lifecycle reload.

`confirm` resolves to `{ success: true, data }` or `{ error }`. A replacement
that renders its own `CnFormDialog` **must** pass that result to the dialog's
`setResult()`:

```js static
async onConfirm(formData) {
  const result = await this.confirm(formData)
  this.$refs.dialog.setResult(result)
}
```

`CnFormDialog` sets its `loading` flag on submit and only `setResult` clears
it, and `no-close` is bound to `loading`. A replacement that ignores the
result locks its own modal open, on success as well as on failure.

### Notes

- `show` already carries the page's own visibility guards, including the one
  that keeps the edit form shut until the record has loaded. Bind `v-if="show"`
  rather than reimplementing visibility, or a form opened before the fetch
  lands will show blanks that Save would write over the record.
- One slot covers both dialogs. They are mutually exclusive, since create mode
  is by definition a page with no object id; `item` is `null` (or the route
  prefill) in create mode and the record when editing.
- `confirm` and `show` are bound as **props**, not events. `CnPageRenderer`
  mounts a manifest-declared replacement as
  `<component :is="…" v-bind="slotProps" />`, which binds props only, so a
  manifest replacement can declare `props: ['show', 'item', 'schema',
  'confirm', 'close']` and receive the whole contract.
- Passing no slot changes nothing: the built-in dialogs render exactly as
  before.

## Integration props (AD-19)

| Prop | Default | Description |
|---|---|---|
| `surface` | `'detail-page'` | Rendering surface forwarded to integration widgets (`type === 'integration'`) in the grid layout. Drives the AD-19 surface fallback. |
| `integrationContext` (`integration-context`) | `null` | Object context `{ register, schema, objectId }` forwarded to integration widgets. Derived from `sidebarProps` + `objectId` when omitted. |

## Built-in Actions menu

The header carries the shared [CnActionsMenu](./cn-actions-menu.md) overflow (Refresh / Documentation / Request a feature) after any `#actions` slot content. Refresh and Request-a-feature are on by default.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showRefresh` | Boolean | `true` | Show the Refresh item. Emits `@refresh`; default fires the `cn:page:refresh` event-bus channel. |
| `showEditAction` | Boolean | `false` | Show a header **Edit** button opening the record's schema form. Needs `register` + `schema` + `objectId`. Emits `@edited` on save. |
| `formSize` (`form-size`) | String | `'normal'` | NcDialog size for this page's create and edit form dialogs (`'small'`, `'normal'`, `'large'`). Set from the manifest as `config.formSize`. Before 2.44.0 the page passed no size, so both forms sat at `normal` however many properties the schema declared, while a manifest `open-form` header action could already ask for `large`. |
| `formColumns` (`form-columns`) | Number | `1` | How many columns the create and edit forms flow their fields into (`1` or `2`). Pair `2` with `formSize: 'large'`, or the two columns are merely two narrow ones. Textareas and JSON editors still span both, and the layout collapses back to one column below 700px. Set from the manifest as `config.formColumns`. |
| `editLabel` | String | `''` | Label for the header Edit button. Defaults to a translated "Edit". |
| `editTitle` | String | `''` | Title of the record edit form, run through the host translate. Empty uses the Edit button's label. |
| `editSubtitle` | String | `''` | One line under the edit form's title, run through the host translate. Empty shows none. |
| `editConfirmLabel` | String | `''` | The edit form's save button, run through the host translate (manifest `config.editConfirmLabel`), such as "Save changes". Empty keeps the form's own label. |
| `editEyebrow` | String | `''` | One short line over the edit form's title (PqTicketBewerken "Bewerken · PQ-2026-0417"), run through the host translate. Like the title and subtitle it may name the record with `{field}` tokens. Empty shows none. |
| `editFootnote` | String | `''` | A note the record edit form closes on, under its fields (PqTicketBewerken "De status wijzig je hier niet: ..."), run through the host translate (manifest `config.editFootnote`). Empty shows none. |
| `draftAppId` | String | `''` | The app a form draft belongs to, forwarded to every form this page opens as CnFormDialog's `draftAppId`, so what a user typed and did not save is kept and offered back under this app's key (manifest `config.draftAppId`). |
| `allowDraft` | Boolean | `false` | Offer "Save draft" on the create form, forwarded as CnFormDialog's `allowDraft`. On an edit form it is offered only while the record is still a draft (manifest `config.allowDraft`). |
| `draftField` | String | `'isDraft'` | The boolean property that marks a record as a draft, CnFormDialog's `draftField` (manifest `config.draftField`). |
| `showRequestFeature` | Boolean | `true` | Show the Request-a-feature item. Emits `@request-feature`; the default opens the forge's feature-request issue form (repo and forge injected by CnAppRoot) in a new tab, pre-filled with the page title and `surface: "detail:<id>"`. |
| `documentationUrl` | String | `''` | When set, adds a **Documentation** entry opening the link in a new tab. Empty hides it. |
| `documentationLabel` | String | `t('Documentation')` | Pre-translated Documentation label. |
| `pageId` | String | `''` | Stable id for the menu surface + `@refresh`/`@request-feature` payloads; falls back to a slugified `title`. |
| `specRef` | String | `''` | Accepted for backward compatibility with the removed in-product suggestion modal; no longer forwarded anywhere (the forge issue form asks for its own context). |
| `refreshing` | Boolean | `false` | While true, the Refresh item is disabled and shows a loading spinner for as long as this stays true (reflects the real refresh time). |
| `refreshLabel` | String | `t('Refresh')` | Pre-translated Refresh label. |
| `requestFeatureLabel` | String | `t('Request a feature')` | Pre-translated Request-a-feature label. |
| `actionsMenuLabel` | String | `t('Actions')` | Pre-translated overflow-menu trigger label. |

| Slot | Description |
|------|-------------|
| `actions` | Buttons rendered in the page header beside Edit. Receives the resolved `object`, `objectId`, `schema`, `objectType` and `store`. |

Manifest `headerActions` are NOT part of this table: the page renders them
itself, as items in the header's Actions menu above the Request-a-feature /
Report-a-bug / Documentation trio. See the `headerActions` prop.

## Action handlers (manifest-actions-dispatch)

CnDetailPage consumes the same `actions[].handler` contract as CnIndexPage. When a CnIndexPage is nested INSIDE a detail page, the `cnCustomComponents` registry inject continues to come from the surrounding `CnAppRoot` — no extra wiring is needed at the detail-page level. See [CnIndexPage.md → Action handlers](../CnIndexPage/CnIndexPage.md#action-handlers-manifest-actions-dispatch) for the reserved-keyword table, the registry resolution semantics, and the manifest declaration example.

### Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showRelatedObjects` | Boolean | `true` | Whether to render the Related section beneath the data widget. Set `false` on pages that surface relations elsewhere (e.g. the sidebar) to drop the section. |
| `lifecycleActions` | Object \| null | `null` | Declarative status-gated transitions, listed in the header Actions menu and driven by the object's `x-openregister-lifecycle`. `{ field: 'status' }` fetches allowed transitions from OpenRegister's `/available-actions`; an explicit `{ transitions: [...] }` is filtered client-side by current state. Emits `@transitioned`. See [CnLifecycleActions](../CnLifecycleActions/CnLifecycleActions.md) / docs `cn-lifecycle-actions.md`. |
| `inlineActions` | Number \| null | `null` | Set to fold this page's own Edit button in with the header actions, so it becomes an entry in the Actions menu rather than a button beside it. `null` keeps Edit standalone. The number caps nothing here — this page draws its header actions as Actions-menu entries (`display: "menu"`), where there are no buttons to cap; it is still `CnActionButtons`' `inline` count for a host mounting that component in `buttons` mode. |
| `editInMenu` | Boolean | `false` | Put this page's Edit in the Actions menu instead of a button, in every look (also the board look, which ignores `inlineActions`). |
| `relatedCollections` | Array | `[]` | Declarative related-object list sections below the body; each `{ title?, register, schema, filter?, columns?, sort?, limit?, rowRoute? }` renders a `CnObjectListWidget` scoped to this object via `@objectId`. Emits `@related-row-click`. See docs `cn-related-collections.md`. |
| `summaryAggregates` | Array | `[]` | Declarative cross-schema count/sum/avg chips in the header; each `{ label, register, schema, metric?, field?, filter?, format? }` scoped to this object. See docs `cn-summary-aggregates.md`. |
| `relationLinks` | Array | `[]` | Declarative relation-link actions; each `{ label?, register, schema, fkField, labelField?, allowCreate?, title?, selectLabel? }` opens a search-and-link modal that patches a FK on this object. Emits `@relation-linked`. See docs `cn-relation-link-modal.md`. |
| `bodyWidgets` | Array | `[]` | Declarative IN-BODY sections; each `{ id?, component, title?, props?, placement?, colSpan? }` renders a registered host-app component as a titled body section (NOT the sidebar) with token-resolved props (`@objectId` / `@object.<field>` / `@workspace.<key>`) and the object context provided on `cnSectionContext`, whose `setObject(object)` shows an object a section saved without a re-fetch. `placement` = `before-body`/`after-data`/`after-related`/`end`. No sidebar tab required. See docs `cn-body-sections.md`. |

## Header actions menu

The page header's overflow menu carries Refresh plus the mandatory trio Request a feature / Report a bug / Documentation.

| Prop | Type | Default | Description |
|---|---|---|---|
| `showReportBug` | Boolean | `true` | Whether the Report-a-bug entry renders in the page-header menu. |
| `showDocumentation` | Boolean | `true` | Whether the Documentation entry renders. Its target is resolved by the shared menu from the app-wide documentation base plus this page's id, so leaving it on costs the host nothing. |

## The action model

Four levels of action and the case surfaces around them. All opt in. See [the reference page](../../../docs/components/cn-detail-page.md#the-action-model) for manifest examples.

| Prop | Type | Default | Description |
|---|---|---|---|
| `primaryActionByStage` | Object \| null | `null` | Map from a stage value to the primary action: an action object or the id of a header action. Falls back to `primaryAction`. |
| `stageField` | String | `'status'` | Dot-path to the record's stage. |
| `quickActions` | Array | `[]` | At most three always visible header buttons. |
| `followRow` | Object \| null | `null` | Board follow row: `presence: true` says who else has the record open, before the Follow control; `count: false` draws no follower count. |
| `quickActionsFrom` | String | `''` | A field path, read like a `visibleWhen` field (e.g. `@context.caseType.quickActions`), whose list of `headerActions` ids picks this record's quick actions in that order. Undeclared ids and actions written out in the data are dropped; an empty or missing list keeps `quickActions`. |
| `primaryActionFrom` | String | `''` | A field path (e.g. `@context.caseType.primaryAction`) naming the declared header action drawn as this record's primary button. Only an id of `headerActions` is taken, and only while its own `visibleWhen` shows it; otherwise the stage's primary action and `primaryAction` stay. `quickActionsFrom` also takes a list of paths: the first that names a declared action wins. |
| `transitionActionsFrom` | String | `''` | A field path (e.g. `@context.caseType.transitionActions`) whose list of transition actions joins this record's header actions, each `{ id, label, to \| transition, reason?, icon?, successMessage? }`. One is offered only while OpenRegister's `/available-actions` offers its move, so the record's data cannot widen what a reader may do. |
| `actionsMenu` | Object \| null | `null` | `{ showRefresh?, showHelpLinks?, label? }` for the overflow menu. |
| `nextStep` | Object \| null | `null` | The "what now" card per stage, rendered by `CnNextStepCard`. `stagesFrom` (a field path such as `@context.caseType.nextStep`) reads the stages from the record when it holds them. |
| `typePill` | Object \| null | `null` | `{ field, colorMap?, labels?, variant? }`, a pill above the title. Instead of `field`: `text` (a constant), `countFrom` + `countLabel` (a count of a related list) or `endpointSource` (`{ url, params?, responsePath }`, a value an endpoint answers, such as a state the record cannot store). |
| `statusPill` | Object \| null | `null` | A second pill, same shape. |
| `headerFields` | Array | `[]` | Fields shown as chips under the title (manifest `config.headerFields`). Each entry is a property key, or `{ key, format, labelField, colorField, warnWhenPast }`; `format` is `text` (default), `mono`, `badge`, `user` or `date`. A `$ref` value shows `labelField` of the referenced object and falls back to the raw id in mono; a badge maps `colorField` (`success`, `warning`, `error`, `info`, `neutral`) to a variant; `warnWhenPast` gives a past date the error variant. An empty value shows no chip, a page without the key shows no row. Each chip reads "Title: value" to a screen reader, and the row prints as plain text. |
| `headerFieldsPlain` | Boolean | `false` | Draw the header fields as one plain line of muted text with a middle dot between the values, without chip frames (manifest `config.headerFieldsPlain`). |
| `headerFacts` | Array | `[]` | Labelled facts under the record's name (manifest `config.headerFacts`): `[{ label, text, when? }]`, each `text` a template filled from the record as `headerLine` is. A fact whose `when` does not hold, or whose template fills no token, is left out. |
| `tabsInHeader` | Boolean | `false` | Draw the tab strip of the body's `tabs` widget at the foot of the header card (manifest `config.tabsInHeader`). The widget keeps its panels and its open tab; only its strip moves. |
| `sideColumn` | Array | `[]` | Widget definitions or widget ids, rendered as a column of cards beside the body. An entry with `tabs` shows only while one of those body tabs is open. |
| `sideColumnFrom` | String | `''` | A field path, read like a `visibleWhen` field (e.g. `@context.caseType.sideCards`), whose list of ids picks the `sideColumn` entries this record shows and their order. Any other value keeps `sideColumn` as declared. |
| `tabsFrom` | String | `''` | A field path, read like a `visibleWhen` field, whose list of tab ids picks the tabs of the page's `tabs` widgets and their order for this record: `@context.caseType.tabs` reads the list a case type keeps (DqAanbesteding: Inschrijvingen, Publicaties, Bestanden, Historie). A tab's id is its `id`, else its `widgetId`, or the string entry. An empty or missing list keeps the declared tabs; edit mode shows them all. |
| `sourceConfig` | Object \| null | `null` | The config of a record source that needs one (manifest `config.sourceConfig`). With `entitySource: "endpoint"`: `url`, an app path with `{id}` for the record id, and optional `recordPath`, where the record sits in the answer. |
| `notFoundReasons` | Object | `null` | What the not-found state says, by the reason an `entitySource: "endpoint"` answered its 404 with (manifest `config.notFoundReasons`): `{ reasonPath?, messages, default? }`. `reasonPath` is where the reason sits in the answer (`reason` by default), `messages` maps a reason to its text, `default` is said for a reason not listed or an answer with no body. The texts go through the app's translate; without a `default` the library's own not-found text shows. |
| `verbEndpoints` | Object | `null` | App routes that replace a record source's own route for a verb, by verb id (manifest `config.verbEndpoints`), such as `{ "complete": "/apps/dossiq/api/case-tasks/{id}/complete" }` for an app that checks something of its own before the engine completes the task. `{id}` is the record id. Only read with `entitySource`. |
| `accessPurpose` | Object | `null` | Ask for a purpose before the record opens (manifest `config.accessPurpose`): `{ when, options, url, checkUrl?, title?, description? }`. `when` is a `visibleWhen` condition on the record and its `visibilityContext` records; `options` are the purposes offered (`{ value, label, hint? }`, a `hint` being a line under the option that says what choosing it does; "Other" with a written purpose is always added); `checkUrl` is asked first (GET), and an answer `{ required: false }` opens the record without the dialog, because the app recorded the purpose itself; `url` is the app endpoint that records the purpose (POST `{ purpose, note }`, `{objectId}` filled in). Nothing of the record shows until the endpoint accepts, and the same record is not asked again in the same browser session. A refusal keeps the record closed. `null` asks nothing. |
| `isAdmin` | Boolean \| null | `null` | Shows `adminOnly` header actions. `null` reads it from Nextcloud. |

## A body widget's own cards in the side column

A widget in the body can show cards about what is selected in it in the side column, in place of the generic side cards (DqDocumentenBeheer: "Wie mag dit zien: <file>" and "Controlegetal" while files are ticked). The page provides `cnDetailSideColumn`:

| Member | Meaning |
|---|---|
| `available` | Whether the page draws a side column. Without one the widget keeps its cards where they were. |
| `target` | A selector for the slot at the top of the side column, to `<Teleport>` the cards to. |
| `claim(owner, on)` | Start (`true`) or stop (`false`) showing cards there. While any owner claims, the generic side cards stand aside; they come back when the last one lets go. Release on unmount. |

## The record as a place

`listNavigation`, `primaryAction`, `tabInAddress` and `tabRoutes` make a record somewhere a handler stays. All four are off by default. `tabRoutes` puts the tab in the path (`/projects/12/board`) instead of `?_tab=`. See [the reference page](../../../docs/components/cn-detail-page.md#the-record-as-a-place).

`previousTo` and `nextTo` (default `null`) take `useListNavigation`'s `previousRoute` / `nextRoute` and turn the previous and next controls into real links, so they can be opened in a new tab. The link navigates by itself; `previous-record` / `next-record` are still emitted, with `{ event, to }`, and `goPrevious` / `goNext` do not push again when they receive that payload.

## Records that are not objects (`config.entitySource`)

A detail page reads its record from the object store through `register` +
`schema`. A record that is not a register/schema object names a registered
entity source instead, the same registry and the same name `CnIndexPage`
lists it with. `organisations` reads the OpenRegister organisation whose uuid
is the route's id (`GET /apps/openregister/api/organisations/{uuid}`):

```json
{
  "id": "organisation-detail",
  "route": "/organisations/:id",
  "type": "detail",
  "config": {
    "entitySource": "organisations",
    "statusPill": { "field": "status" },
    "typePill": { "field": "type" },
    "headerFields": [{ "key": "slug" }],
    "layout": [{ "id": "1", "widgetId": "facts", "gridX": 0, "gridY": 0, "gridWidth": 6 }],
    "widgets": [{
      "id": "facts",
      "type": "facts",
      "title": "Details",
      "content": { "fields": [
        { "path": "slug", "label": "Slug" },
        { "path": "created", "label": "Created", "format": "date" },
        { "path": "contactEmail", "label": "Contact", "format": "email" },
        { "path": "kvk", "label": "KvK" }
      ] }
    }]
  }
}
```

The record feeds everything a fetched object feeds: the title, the pills, the
header fields, the widgets, and the `@objectId` / `@object.*` tokens. A tab
that lists register objects belonging to the organisation filters on
`@objectId`, e.g. `{ "type": "object-list", "content": { "register": "...",
"schema": "...", "filter": { "tenantRef": "@objectId" } } }`. The record's
`id` is its uuid, as an object's is.

`entitySource` wins over `register` + `schema`. A name that is unknown, or a
source that cannot read one record, shows no record and warns in the console.
A refusal (403) or a missing record (404) shows the not-found state; which
records the viewer may read is OpenRegister's decision. Refresh and
`cn:page:refresh` re-read the record. There is no Edit: a record source has
no schema form.

## Not found

When the schema-driven fetch answers 404 the page shows a not-found state whose back button is a router link to `notFoundRoute` (default `null`, which means the app root `/`). `notFoundRouteLabel` names that page in the button's "Back to …" label.

### Type eyebrow and breadcrumb

`showTypeEyebrow` (default `true`) can drop the type label above the record name. `breadcrumb` (`{ label, route?, params?, href?, icon? }`) draws a breadcrumb line above the header: that crumb, then the record's name as the current crumb. The label shows as text; `icon` draws an icon instead.

### Header card and header widget

`headerCard` (default `false`) draws the header as a bordered card. `headerWidget` (default `''`) names a widget in `widgets` to render inside the header under the title, without a card of its own and out of the body grid: the stages bars of the board's case card.

`visibilityContext` (default `{}`) names records the page reads beside the loaded one, `{ <name>: { field, register, schema } }`. A grid widget's `visibleWhen` is read against the record, and against those records as `@context.<name>.<path>`, so a case page can show a widget for some case types only (`{ "field": "@context.caseType.category", "op": "in", "value": ["Sociaal domein"] }`). A widget without `visibleWhen` shows as before; a conditional one stays out of the grid until the record and the named records have loaded.

`showWidgetActions` (Boolean, default `true`): `false` (manifest `config.showWidgetActions: false`) drops the overflow Actions menu from the cards of the body grid and the side column, unless a widget definition sets `showActions: true`.

### Favourite and follow

`favourite` and `follow` (Boolean, default `null` = automatic): the star and the Follow toggle beside the title render when the object carries `@self.favourite` / `@self.watching`; `false` (manifest `config.favourite: false` / `config.follow: false`) removes them. `followNotifies` (Boolean, default `true`): `false` when the register sends no change notifications, so the Follow tooltip says so. `extend` (Array, default `[]`): extra `_extend[]` values for the object read; `@self.can` is added while the Follow toggle can render.

### Record rights

`permissions` (Boolean, default `false`, manifest `config.permissions: true`): the object read asks for `@self.can`, also with `follow: false`. While `can.update` is `false` the page's Edit button, the header actions with `role` `edit` or `update`, and the inline editors of the data and map widgets are off. A record without `can` keeps every control. The rights reach the widgets as `cnRecordCan` and `cnRecordEdit.denied`, and the `actions` slot as `can`. A widget can show on them with `visibleWhen`, for example `{ "field": "@self.can.update", "op": "eq", "value": false }`.

### Read state

`markRead` (Boolean, default `true`): send `PUT .../read-state` once after an unread object has rendered; `false` (manifest `config.markRead: false`) sends nothing. `markUnreadNavigatesBack` (Boolean, default `false`): go back after Mark as unread. Event `marked-unread` after the Actions-menu entry Mark as unread.

### The board look

`look` (String, default `''`): `nextcloud` or `board`; empty takes the app's look. `headerMeta` (String): the meta line on row 2 of the board header, a field template such as `via {channel}` (manifest `config.headerMeta`). `headerMetaCounts` (Object): lists the meta line counts as `{count:<name>}`, a register list `{ register, schema, filter? }` or a named source `{ entitySource }` (manifest `config.headerMetaCounts`). `headerMetaLastChange` (Boolean): read the record's newest create or update audit entry into the meta line as `{_lastChange.userName}` and `{_lastChange.created|date}` (manifest `config.headerMetaLastChange`). `tabsLabel` (String): the accessible name of the tab list (manifest `config.tabsLabel`). `identifierField` (String): the field named in the last line of the History side card (manifest `config.identifierField`). `titleField` (String): the record field the header names the record by, such as an invoice number (manifest `config.titleField`); an empty value falls back to the display name. `titleTemplate` (String): a line built from the record's fields that the header names it by, such as `Shift {floatAt|date}, {drawer}`, in the host's translation (manifest `config.titleTemplate`); a template with an empty field falls back to `titleField`. See `docs/components/cn-detail-page.md`.

## A record that is read-only by a condition (`readOnlyWhen`)

`readOnlyWhen` (manifest `config.readOnlyWhen`) is a condition on the record in the `visibleWhen` grammar. While it holds, the page treats the record as one this reader may not update, as with `can.update` `false`: no Edit button, no header actions with `role` `edit` or `update`, no inline editors. `{ "field": "mergedInto", "op": "notEmpty" }` keeps a merged record from being edited. See the props table in `docs/components/cn-detail-page.md`.

## More props

- `layoutLeaf` (`string`): leaf id of a page-layout provider (manifest `config.layoutLeaf`, for example `buildiq-page-layout`). Once the record has loaded the page reads `{layoutApiBase}/objects/{register}/{schema}/{id}/integrations/{layoutLeaf}`, and the first answered layout replaces, part by part, `headerFields`, the order and labels of `sidebarTabs` and the body `widgets`. Empty (default) makes no request; a failing read renders the manifest unchanged.
- `layoutApiBase` (`string`): the API base the `layoutLeaf` read goes through, the same base `CnIntegrationCard` reads leaves from.
