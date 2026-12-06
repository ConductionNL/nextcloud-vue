import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnObjectSidebar.md'

# CnObjectSidebar

Right sidebar for entity detail pages. Provides standardized tabs — Files, Notes, Tags, Tasks, and Audit Trail — that integrate with OpenRegister API endpoints bridging to Nextcloud-native APIs. Each tab is optional and independently overridable via slots.

**Wraps**: NcAppSidebar, NcAppSidebarTab

## Try it

<Playground component="CnObjectSidebar" />

## Tabs

| Tab ID | Label | Content |
|--------|-------|---------|
| `files` | Files | File attachments via `CnFilesTab` |
| `notes` | Notes | Notes list and add form via `CnNotesTab` |
| `tags` | Tags | Tag management via `CnTagsTab` |
| `tasks` | Tasks | Task list via `CnTasksTab` |
| `auditTrail` | Audit Trail | Change history via `CnAuditTrailTab` |

### Open in Office

`CnFilesTab` shows the object's folder in `CnFilesBrowser`, read through OpenRegister's files API by default (`source: 'openregister'`): whoever may read the object browses its folder and subfolders, with the object's title on the root crumb, and only a person who may update it can add, rename or delete. `source: 'webdav'` keeps the earlier lookup in the person's own Files. When the folder cannot be listed (no read on the object, or an OpenRegister without the folder endpoints), the tab shows its attachments list.

A file row in `CnFilesTab` offers **Open in Office** when Nextcloud Office (richdocuments) is there for the person and opens the file's type. The tab reads both from richdocuments' capabilities: it publishes them only to a person it lets use Office, and lists the mime types it opens by default. Without Office, or for any other type, the action is not shown.

The action links, in a new tab, to OpenRegister's Office page `/apps/openregister/office/{register}/{schema}/{objectId}/{fileId}`. That page applies the object's own rule: a person who may update the object edits the document, a reader gets it read-only, and anyone else gets a 404. The tab does not decide this; the server does. Relabel it with `openInOfficeLabel`.

## Usage

```vue
<!-- Basic usage -->
<CnObjectSidebar
  object-type="pipelinq_lead"
  :object-id="lead.id"
  :register="registerConfig.register"
  :schema="registerConfig.schema" />

<!-- Hide specific tabs -->
<CnObjectSidebar
  object-type="pipelinq_lead"
  :object-id="lead.id"
  :hidden-tabs="['tasks', 'tags']" />

<!-- Override a tab with custom content -->
<CnObjectSidebar object-type="pipelinq_lead" :object-id="lead.id">
  <template #tab-notes="{ objectId }">
    <MyCustomNotesComponent :id="objectId" />
  </template>
</CnObjectSidebar>

<!-- Add an extra custom tab -->
<CnObjectSidebar object-type="pipelinq_lead" :object-id="lead.id">
  <template #extra-tabs>
    <NcAppSidebarTab id="relations" name="Relations" :order="6">
      <template #icon><LinkVariant :size="20" /></template>
      <RelationsList :object-id="lead.id" />
    </NcAppSidebarTab>
  </template>
</CnObjectSidebar>
```

### Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `objectType` | String | ✓ | — | Entity type identifier (e.g. `'pipelinq_lead'`) — used as the sidebar title fallback |
| `objectId` | String | ✓ | — | Object UUID passed to all tab components |
| `register` | String | | `''` | OpenRegister register ID |
| `schema` | String | | `''` | OpenRegister schema ID |
| `objectData` | Object | | `null` | The loaded object, forwarded to prop-driven tab widgets (the `data` / `metadata` built-ins) as `objectData`. The sidebar is otherwise coordinate-based; hosts like `CnDetailPage` (via `CnAppRoot`) publish the loaded object here. |
| `objectSchema` | Object | | `null` | The resolved JSON Schema object, forwarded to the `data` built-in tab widget (which needs the schema definition, not the `schema` slug). Published by hosts like `CnDetailPage` (via `CnAppRoot`). |
| `hiddenTabs` | Array | | `[]` | Tab IDs to hide: `'files'`, `'notes'`, `'tags'`, `'tasks'`, `'auditTrail'` |
| `open` | Boolean | | `true` | Whether the sidebar is visible |
| `title` | String | | `''` | Sidebar title (defaults to `objectType`) |
| `subtitle` | String | | `''` | Sidebar subtitle |
| `subtitleProp` | String | | `''` | **Deprecated** — use `subtitle` instead |
| `apiBase` | String | | `'/apps/openregister/api'` | Base URL for OpenRegister API calls |
| `filesLabel` | String | | `'Files'` | Files tab label |
| `notesLabel` | String | | `'Notes'` | Notes tab label |
| `tagsLabel` | String | | `'Tags'` | Tags tab label |
| `tasksLabel` | String | | `'Tasks'` | Tasks tab label |
| `auditTrailLabel` | String | | `'Audit Trail'` | Audit Trail tab label |
| `tabs` | Array | | `null` | Open-enum tab definitions `[\{ id, label, icon?, widgets?, component?, order? \}]`. When set with at least one entry, REPLACES the hard-coded built-in tab set. See [Custom tabs](#custom-tabs) below. |
| `customComponents` | Object | | `null` | Custom-component registry for tab `component` names and unknown widget `type` values. Falls back to the injected `cnCustomComponents` from a `CnAppRoot` ancestor. |
| `requested-tab` | String | | `null` | Externally-requested active tab id — lets a host deep-link into a specific leaf, e.g. a 'Linked apps' row opening the Mails tab. |
| `on-tab-change` | Function | | `null` | Called with `(tabId, canonicalising)` when the sidebar settles on a tab. `canonicalising` is `true` when the sidebar corrected the request rather than the reader choosing. A host that keeps the tab in the address uses this to write it, so the address always names a tab this reader can see. `CnDetailPage` wires it for you when the page declares `tabInAddress`. |

### A tab you can link to

`requested-tab` in, `on-tab-change` out. The pair is what makes a tab linkable: without the callback the address can ask for a tab but never learn which one actually rendered.

An address naming a tab that does not exist, or one this reader may not see, falls back to the first tab they can see and warns once. That fallback reports `canonicalising: true`, so the host rewrites the address to the tab that is really showing. Silently showing a different tab than the address names is the failure here, because the reader then sends a colleague a link that opens somewhere else again.

A tab's `component` name is resolved against the v2 component registry (`cnRegistry` inject from `CnAppRoot`, ADR-036) **first** — any kind-tagged entry with a `component` field resolves, including `kind: "page"` tab components — then falls back to the legacy `customComponents` map. This lets apps that migrated their sidebar-tab components into `registry.js` (the procest pattern) keep rendering tabs without duplicating them in `customComponents`.

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `update:open` | `boolean` | Emitted when the sidebar is closed; use with `.sync` |
| `mention` | `{ objectId, register, schema, noteId, mentionedUserIds, mentionedGroupIds? }` | Forwarded unchanged from the built-in Notes tab after a note containing at least one `@mention` was created or edited. `mentionedUserIds` is the unique list of mentioned Nextcloud user ids. nc-vue is a frontend library and never dispatches notifications itself — the consuming app listens to this event and creates Nextcloud notifications from its own backend (e.g. `INotificationManager` in the controller that persists the note). Not emitted when the saved note contains no mentions, nor when the Notes tab is overridden via the `tab-notes` slot. |

The Notes tab renders a note's text as a bounded Markdown subset (headings, lists, strong, emphasis, links; raw HTML stays text, see `CnNoteBody`). The author of a note can lock it (**Lock note**, `POST .../notes/{id}/lock`); a locked note shows "Locked by \<name\>" and offers no edit, delete or lock any more, and there is no unlock.

The Notes tab's composer supports `@mention` autocomplete (backed by the core `core/autocomplete/get` OCS endpoint) and stores mentions inline in the note text as `@userId` / `@"user id"` — the same convention as Nextcloud Comments/Talk. Stored mentions render as highlighted chips with the user's display name, degrading to the raw id for unknown/deleted users. The composer also suggests Nextcloud groups, stored as `@"group/<gid>"` and shown as group chips; `mentionedGroupIds` (present only when a group is mentioned) carries the group ids, and expanding a group to its members stays with whoever dispatches the notifications.

The Notes tab also takes replies and pasted images, from the shared [CnNoteComposer](./cn-note-composer.md) and [CnNoteBody](./cn-note-body.md). When the notes response carries a `parentId` key on its notes, each note offers **Reply** (named after the author it answers); a reply is created with `parentId` and shows under its top-level note as a nested list, one level deep, oldest first, and a reply to a reply attaches to the same top-level note. Without the `parentId` key no Reply is shown. An image (`image/*`) pasted or dropped into the composer is uploaded to the record's files and inserted as `![name](url)`; a note renders only images that are files of the same record as images, and any other image URL as a link.

### Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `tab-files` | `{ objectId, objectType }` | Override the Files tab content |
| `tab-notes` | `{ objectId, objectType }` | Override the Notes tab content |
| `tab-tags` | `{ objectId, objectType }` | Override the Tags tab content |
| `tab-tasks` | `{ objectId, objectType }` | Override the Tasks tab content |
| `tab-audit-trail` | `{ objectId, objectType }` | Override the Audit Trail tab content |
| `extra-tabs` | — | Additional `NcAppSidebarTab` elements appended after the built-in tabs |

## Custom tabs

The `tabs` prop opens up the closed-enum tab set so apps can drive `CnObjectSidebar` directly from `manifest.json` (`pages[].config.sidebarProps.tabs`). When `tabs` is set with at least one entry, the built-in tabs (Files / Notes / Tags / Tasks / Audit Trail) do NOT render — the consumer-supplied array drives the UI.

```vue
<CnObjectSidebar
  object-type="decision"
  :object-id="decisionId"
  :tabs="[
    { id: 'overview', label: 'Overview', icon: 'eye',
      widgets: [
        { type: 'data',     props: { schema, objectData } },
        { type: 'metadata', props: { objectData } },
      ] },
    { id: 'related', label: 'Related', icon: 'link',
      component: 'MyRelatedTab' },
  ]"
  :custom-components="{ MyRelatedTab }" />
```

### Tab definition shape

| Field | Type | Notes |
|-------|------|-------|
| `id` | String | Required. Unique within the array; used for active-tab tracking. |
| `label` | String | Required. Display label (i18n key already resolved by the consumer). |
| `icon` | String | Optional MDI icon name; rendered via `CnIcon`. |
| `widgets` | Array | Optional. List of `\{ type, props? \}` widget specs (see below). |
| `component` | String | Optional. Registry name resolved against `customComponents`. Mutually exclusive with `widgets` — when both are set, `component` wins and a `console.warn` is logged. |
| `order` | Number | Optional. Defaults to array index + 1. |

### Built-in widget types

| Widget `type` | Resolved component | Required props |
|---------------|--------------------|---------------|
| `ai-features` | [`CnAiFeaturesWidget`](./cn-ai-features-widget.md) | `declaration`, `featuresEndpoint` and the optional prompt / ask / decision endpoints (hermiq AI features on the record) |
| `data` | [`CnObjectDataWidget`](./cn-object-data-widget.md) | `schema`, `objectData` (forward via per-widget `props`) |
| `metadata` | [`CnObjectMetadataWidget`](./cn-object-metadata-widget.md) | `objectData` |
| `audit` / `audit-trail` | [`CnAuditTrailTab`](./cn-object-sidebar.md) | — (register / schema / objectId flow from the shared context) |
| `object-table` | [`CnWidgetObjectTable`](./cn-widget-object-table.md) | `source` **or** `endpointSource`, `columns` (forward via per-widget `props`) |
| `object-permissions` | [`CnObjectPermissionsTab`](./cn-object-permissions-tab.md) | optional `fieldRules`, `historyEnabled`, `sourceLabels` (read-only grants with provenance and history) |
| `integration` | The tab of the registered integration `integrationId` names | `integrationId` (on the widget, not in `props`). Nothing renders when the integration is not registered. |

Any other `type` value resolves against the `customComponents` registry — the explicit `customComponents` prop wins over the injected `cnCustomComponents` (mirroring `CnPageRenderer`'s pattern). A type none of those claim, but that is a library widget type (`kb-search`, `facts`, ...), renders that widget with its `content`, the object id and the object:

```json
{ "id": "knowledgeBase", "label": "Knowledge base", "widgets": [{ "type": "integration", "integrationId": "xwiki" }] }
{ "id": "search", "label": "Search", "widgets": [{ "type": "kb-search", "content": { "space": "KCC" } }] }
```

The `object-table` type (#89) renders a declarative list scoped to the sidebar's parent object — its `source.filter` resolves `@objectId` / `@object.<field>` tokens against the object context the sidebar provides (see [Shared object context](#shared-object-context)). This is how a detail page's ZGW-style relation tab (e.g. a zaak's *besluiten*, filtered by `{ zaak: "@objectId" }`) renders with no bespoke component:

```js
tabs: [{
  id: 'besluiten',
  label: 'Besluiten',
  widgets: [{
    type: 'object-table',
    props: {
      source: { register: 'ztc', schema: 'besluit', filter: { zaak: '@objectId' } },
      columns: [{ key: 'identificatie', label: 'Besluit' }, { key: 'datum', label: 'Datum' }],
    },
  }],
}]
```

### Shared object context

Every widget and component mounted inside a custom tab receives the parent `CnObjectSidebar`'s `objectId` / `objectType` / `register` / `schema` / `apiBase` as default props (matching the context the built-in tabs receive). Per-widget `props` win on conflict, so a tab can override `objectData`, `apiBase`, etc. without losing the rest of the context.

For widgets that resolve `@objectId` / `@object.<field>` tokens through injection rather than props (the `object-table` built-in), `CnObjectSidebar` also **provides** a reactive `cnObjectContext` (`{ objectId, object, register, schema }`) seeded from its own props — mirroring `CnDetailPage`. When the sidebar is nested inside a `CnDetailPage` that already provides a richer context (with the loaded `object`), the sidebar defers to the ancestor so `@object.<field>` keeps resolving; standalone, it seeds `@objectId` + register/schema from its props.

### Backwards compatibility

Apps satisfied with the default tab set make NO changes — leave `tabs` unset and the hard-coded built-in tabs render exactly as today, including the `#tab-files` / `#tab-notes` / `#tab-tags` / `#tab-tasks` / `#tab-audit-trail` / `#extra-tabs` slot overrides. The `tabs` prop is purely additive.

### Widget props

A `widgets[]` tab entry `{ type, props }` gets the shared object context (`objectId`, `objectType`, `register`, `schema`, `apiBase`, `objectData`) and, of its own `props`, only the ones its component declares; those win over the shared context. A prop the component does not declare is left out, with a development warning, so it cannot land on the component's root. A component with `inheritAttrs: false` keeps every prop.

## Live updates (collaborative editing)

`CnObjectSidebar` auto-subscribes to live updates for the active object when both `objectStore` and (`objectType` + `objectId`) are provided. This wires [`useObjectSubscription`](../utilities/composables/use-object-subscription.md) into the sidebar lifecycle so the cached object stays fresh as remote users edit, and downstream tabs (`CnObjectDataWidget`, `CnAuditTrailTab`, etc.) re-render reactively without polling.

| Prop | Default | Behaviour |
|------|---------|-----------|
| `subscribe` | `true` | When `false`, skips the auto-subscribe (useful for read-only / archive surfaces). |
| `objectStore` | `null` | Pinia store instance. When omitted, the auto-subscribe is skipped. |

The locked-banner UX lives on [`CnDetailPage`](./cn-detail-page.md) for v1 — sidebars host so many editor surfaces (each tab) that the banner would compete with tab content. Consumers needing lock UX inside a sidebar tab should consume [`useObjectLock`](../utilities/composables/use-object-lock.md) directly inside the tab component.

## Integration registry props (AD-19)

| Prop | Type | Default | Notes |
|---|---|---|---|
| `useRegistry` (`use-registry`) | Boolean | `true` | Use the pluggable integration registry (ADR-019) to drive the tabs — one tab per provider registered on `window.OCA.OpenRegister.integrations`. The canonical five built-ins (files / notes / tags / tasks / audit-trail) ship as providers in `builtinIntegrations` and are registered by OpenRegister's bootstrap, so the default surface is unchanged for apps that register them. Set `false` to opt back into the legacy hardcoded-tabs path (renders the five built-in tabs directly and supports `#tab-<id>` slot overrides) — for consumers that don't call `registerBuiltinIntegrations()`. `hiddenTabs` / `excludeIntegrations` apply in both modes. Mutually exclusive with the open-enum `tabs` prop — `tabs` wins when both are set. |
| `excludeIntegrations` (`exclude-integrations`) | String[] | `[]` | Integration ids to exclude when rendering registry-driven tabs. Mirrors `hiddenTabs` for the legacy mode. |

### A tab from a leaf built on another Vue major

A provider registered with `renderMode: 'mount'` gets no SFC tab. The sidebar renders a [CnLeafMountHost](./cn-leaf-mount-host.md) in its tab panel instead and calls the provider's `mount(el, props)` with `{ register, schema, objectId, surface }` the first time the tab is opened, not before. Leaving the tab or closing the sidebar calls `unmount(el)`; opening another object while the tab is open unmounts and mounts again with the new context. A leaf whose `mount` throws shows an inline error in its own tab only. Providers without `renderMode` keep the SFC path unchanged. The contract is in the [integration registry guide](../integrations/registry.md#two-render-modes).

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnObjectSidebar.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnObjectSidebar/CnObjectSidebar.vue) and update automatically whenever the component changes.

<GeneratedRef />

## Tasks from OpenRegister flow tasks (`tasksSource`)

`tasksSource` (String, default `'vtodo'`) is passed to the Tasks tab as its `source`. With `'flow-tasks'` the tab lists the OpenRegister flow tasks anchored on the record (`GET /apps/openregister/api/flow-tasks?objectUuid=<id>`): open ones first by due date with overdue marked in words, finished ones folded under "Done". A form creates a task on the record (title, assignee as a user or a group pool, optional due date and description), and each row offers exactly the verbs in its `can` list that the tab has a control for (Claim, Unclaim, Reassign, Complete, Cancel). A verb the server refuses shows its message on the row and leaves the row as it was. A row without a `can` key offers no verb and links to the task page. The tab emits `count` with the number of open tasks. With the default `'vtodo'` nothing changes.

## Restoring a version

`CnAuditTrailTab` (the built-in Audit Trail tab and the sidebar `audit` widget) takes two props for restoring a record from its history:

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `allowRestore` | Boolean | `false` | Show "Restore this version" on an expanded `create` or `update` entry. |
| `objectData` | Object | `null` | The record as the page holds it. The button is hidden when `@self.actions` is an array without `update`, and disabled (naming the holder) when someone else holds the lock. |

| Event | Payload | Description |
|-------|---------|-------------|
| `restored` | the restored record | Emitted after a confirmed restore; the tab also reloads its list from page one and emits `cn:page:refresh` so the detail page re-reads the record. |

Choosing the button opens a `CnConfirmDialog` with the entry's date and user, saying the restore is a new version that removes nothing. Refusals show a fixed sentence (see [`useRestoreVersion`](../utilities/composables/use-restore-version.md)); the server's own message is never shown.

```json
{ "type": "audit", "props": { "allowRestore": true } }
```

## Action labels in the history tab

`CnAuditTrailTab` also takes `actionLabels` (Object, default `null`), the same map the History card takes: a row reads its label instead of the recorded action, by action and state, by action, or by a `.*` wildcard (`mcp.*` covers every assistant action), with `{actor}`, `{toolId}`, `{state}`, `{changed.<key>}` and `{object.<path>}` filled in. A label shows in the user's language through the app's label lookup (as tab labels do). An action without a label shows as recorded; the expanded details keep the recorded action.

```json
{ "type": "audit", "props": { "actionLabels": { "mcp.*": "Assistant: {toolId}" } } }
```
