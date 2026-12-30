---
sidebar_position: 27
---

# CnAdminSettingsShell

The canonical chrome for a Conduction app's Nextcloud **admin settings page**. It renders the fleet-standard layout so the page header, version card, re-import action and support footer can never drift between apps again.

In top-to-bottom order it renders:

1. a **page title header** — `<App> Settings` / `Configure your <App> installation` (+ optional `docUrl`),
2. a **`CnVersionInfoCard`** — version (read from `loadState` when `appVersion` is omitted), an up-to-date badge, a **Re-import configuration** button wired to the AppHost endpoint `POST /apps/<appId>/api/settings/load`, and a support / SLA footer,
3. the app's own settings sections (the default `<slot>`).

Every app's `AdminRoot.vue` collapses to a thin wrapper around this component.

## Usage

Minimal:

```vue
<template>
	<CnAdminSettingsShell
		app-id="shillinq"
		app-name="Shillinq"
		doc-url="https://shillinq.conduction.nl/docs/intro"
		@reimported="reloadConfig">
		<MyRegisterMapping />
		<MyFeatureSettings />
	</CnAdminSettingsShell>
</template>

<script>
import { CnAdminSettingsShell } from '@conduction/nextcloud-vue'
export default { components: { CnAdminSettingsShell } }
</script>
```

With a real up-to-date check (when the backend reports a configured version):

```vue
<CnAdminSettingsShell
	app-id="opencatalogi" app-name="OpenCatalogi"
	:app-version="running" :configured-version="configured"
	:is-up-to-date="running === configured" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `appId` | String | *(required)* | Nextcloud app id; used for the default re-import endpoint and the version `loadState` key |
| `appName` | String | *(required)* | Human-readable name shown in the header and version card |
| `appVersion` | String | `''` | Running version. When empty, read from `loadState(appId, 'version', 'Unknown')` |
| `environment` | String | `''` | Environment this instance is: `development`, `test`, `acceptance` or `production`. Wins over the active organisation's `environment` field. A non-production value shows a [CnEnvironmentBanner](cn-environment-banner.md) and prefixes the tab title. |
| `title` | String | `''` | Page title. Defaults to `"<appName> Settings"` |
| `description` | String | `''` | Page description. Defaults to `"Configure your <appName> installation"` |
| `docUrl` | String | `''` | Documentation URL (renders the info icon next to the title) |
| `breadcrumbs` | Array | `[]` | Board look: the path under the title, in place of the description, as `[{ label, href? }]`. The last crumb is the current page. |
| `breadcrumbNote` | String | `''` | Board look: a note after the path, behind a dot ("geldt voor de hele organisatie"). |
| `tabs` | Array | `[]` | A tab strip under the header, as `[{ id, label, count? }]`. Each tab's panel is the `tab-<id>` slot; the version card, the credential broker and the default slot show on the first tab only. See [Tabs](#tabs). |
| `tabQueryKey` | String | `'tab'` | The query parameter that holds the open tab's `id`. |
| `tabInFragment` | Boolean | `false` | Keep the open tab in the address fragment (`#<id>`) instead of `tabQueryKey`, and follow the fragment on Back, Forward and a link to `#<id>`. The fleet admin page uses this. See [The fleet admin page](#the-fleet-admin-page). |
| `subTabQueryKey` | String | `'subtab'` | The query parameter that holds the open tab inside the open tab (`tabs[].tabs`). |
| `tabStorageKey` | String | `''` | A browser storage key under which the shell remembers the last opened tab, so the page opens on it again when the address names no tab. The address still wins. Empty remembers nothing. |
| `lazyTabs` | Boolean | `false` | Mount a tab's `tab-<id>` slot only while that tab is open, and unmount it when another tab opens. Off, every panel stays mounted and only the open one shows. See [Tabs](#tabs). |
| `tabsVariant` | `'line' \| 'underline'` | `'line'` | How the `tabs` strip is drawn: `line`, the folder tabs, or `underline`, plain labels on a rule with the open one underlined in the primary colour (board LpBeheerAlgemeen). Passed to CnTabs as its `variant`. |
| `showVersionCard` | Boolean | `true` | Whether to render the version card |
| `versionCardWide` | Boolean | `true` | Under the board look the version card spans the whole settings grid. `false` keeps it one card in the grid. |
| `versionCardPosition` | String | `'start'` | Where the version card and the organisation credential broker sit: `start`, above the app's sections, or `end`, after them (a board that starts with the app's own card, such as DcBeheer). The sections move in the markup, so the keyboard order follows. |
| `supportPosition` | String | `'card'` | Where the support lines go: `card`, in the version card (its footer; with `compact` one "Support" row with the SLA address on the same line), or `end`, as their own wide card after everything else on the first tab (board PqBeheer: one row, the title then the support and SLA lines). |
| `sectionColumns` | Number | `null` | Board look: how many columns the section cards take, `1` (dossiq's boards) or `2` (launchpad's; one again in a narrow window). Empty fits as many 420px columns as the width allows. |
| `compact` | Boolean | `false` | Board look: dossiq's compact version card: "About this `{app}` installation.", no "Application name" row, the up-to-date state inline, support as one row, secondary buttons and no rule above them. The default keeps PqBeheer's card. Labels, the Support row's included, carry no colon. |
| `showAppName` | Boolean | `true` | Board look: the version card draws its "Application name" row. Dossiq's boards pass `false`. |
| `actionsDivider` | Boolean | `true` | Board look: the version card draws a rule above its buttons. Dossiq's boards pass `false`. |
| `inlineUpToDate` | Boolean | `false` | Board look: the version card reads the up-to-date state in its configured version row instead of a disabled button. Dossiq's boards pass `true`. |
| `showOrganisationCredentials` | Boolean | `false` | Render the organisation credential broker (`CnCredentials scope="organisation"`) on this admin page. Opt-in — only an app that actually brokers org-wide secrets should surface it. This is the broker's home since ADR-079 Step 2: it previously lived in a generic `manifest.adminSettings[]` modal on `CnAppRoot`, gated on app ownership, which no app ever declared — so it was unreachable everywhere. Here the access decision is Nextcloud's, made server-side for `/settings/admin/<app>`. |
| `appCredentials` | Array | `[]` | The app's manifest `credentials[]` declarations, forwarded to the broker to drive its informational "apps requesting credentials" list. Only read when `showOrganisationCredentials` is true. |
| `versionTitle` | String | `''` | Version card heading. Empty: the card's own "Version information", translated at render |
| `versionDescription` | String | `''` | Version card description. Defaults to `"Information about the current <appName> installation"` |
| `configuredVersion` | String | `''` | Configured version. When omitted, read from `loadState(appId, 'configuredVersion', '')` (AppHost stamps it on each config import) |
| `isUpToDate` | Boolean | `null` | Whether the install is up to date. When `null`, the shell reads the **real** value from `loadState(appId, 'isUpToDate', true)` (AppHost's GenericAdminSettings compares running vs imported config version). Pass an explicit boolean to override |
| `showUpdateButton` | Boolean | `true` | Show the version card's up-to-date / update button |
| `updating` | Boolean | `false` | Whether an update is in progress |
| `showReimport` | Boolean | `true` | Show the "Re-import configuration" action |
| `reimportUrl` | String | `''` | Override the re-import endpoint. Defaults to `/apps/<appId>/api/settings/load` |
| `showFeatures` | Boolean | `true` | Show the Features section (`CnFeatureToggles`): one switch per feature toggle the app declares, read from `/apps/<appId>/api/settings`. Renders nothing for an app that declares none. |
| `showSupport` | Boolean | `true` | Render the default support footer |
| `supportEmail` | String | `'support@conduction.nl'` | Support contact email |
| `slaEmail` | String | `'sales@conduction.nl'` | SLA contact email (set `''` to hide the SLA line) |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `update` | — | The version card's update button was clicked |
| `reimported` | `object` | Configuration was re-imported successfully (AppHost response payload) |
| `reimport-error` | `Error` | Configuration re-import failed |
| `tab-change` | `string` | The reader opened another tab; the payload is its `id` |
| `sub-tab-change` | `{ tab, subTab }` | The reader opened a tab inside a tab; the payload holds both ids |

## First-time setup actions (ADR-042)

Two optional actions surface the [`CnSetupWizard`](./cn-setup-wizard.md) and the
"help us" modal from the admin page (not personal settings):

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showSetup` | `boolean` | `false` | Show a "Run setup wizard" button that opens `CnSetupWizard`. |
| `setupSteps` | `Array` | `[]` | The `manifest.setup.steps` array passed to the wizard. |
| `showHelp` | `boolean` | `false` | Show a "Help us" link to the forge's feature-request issue form (`helpRepo`). |
| `helpRepo` | `string` | `''` | `<owner>/<repo>` slug for the feature-request modal. |
| `formatters` | `object` | `{}` | Cell formatters by id, as `CnAppRoot`'s `formatters`. The shell provides `cnFormatters` (built-ins, an ancestor's registry, then these), so a table column's `formatter` resolves on an admin page that no `CnAppRoot` wraps. |
| `versionTitleSize` | `number` | `0` | Board look: the version card title size in px when the app's board draws it other than 17px. |
| `descGap` | `number` | `0` | Board look: the gap in px between a card's title and its description when the app's board draws it other than 4px; the content follows 10px further (DqBeheerinstellingen 6, so 16). |
| `plainNotes` | `boolean` | `false` | Board look: the cards' notes draw no icon, and a warning note sits on the board's peach ground with its own edge (the NcBeheerInstellingen boards: DqBeheerGeavanceerd, DqBeheerinstellingen). |

## Slots

| Slot | Description |
|------|-------------|
| default | The app's own settings sections, rendered below the version card (with `tabs`: on the first tab) |
| `tab-<id>` | The panel of the tab with that `id` in `tabs` |
| `tab-<id>-<subId>` | The panel of a tab inside the tab `id` (`tabs[].tabs`) |
| `actions` | Extra action buttons next to the update / re-import buttons |
| `footer` | Replaces the default support / SLA footer |
| `version-items` | Extra key/value rows inside the version card details |

## Tabs

With `tabs` the shell draws a tab strip right under the header, as the admin
boards ShInstellingen and LpBeheerAlgemeen do. The shell's own content (the
version card, the credential broker and the default slot) belongs to the first
tab; every other tab shows its `tab-<id>` slot.

```vue
<CnAdminSettingsShell
  app-id="shillinq"
  app-name="Shillinq"
  look="board"
  :tabs="[
    { id: 'algemeen', label: 'Algemeen' },
    { id: 'velden', label: 'Verplichte velden', count: 12 },
    { id: 'koppelingen', label: 'Koppelingen', count: 5 },
  ]">
  <GeneralSettings />
  <template #tab-velden><RequiredFields /></template>
  <template #tab-koppelingen><Integrations /></template>
</CnAdminSettingsShell>
```

The open tab is in the address (`/settings/admin/shillinq?tab=velden`), so a
link opens it and a reload keeps it. Picking a tab replaces the address entry
rather than adding one, so Back still leaves the page. The strip is a WAI-ARIA
tab list: Tab reaches the open tab, the arrow keys, Home and End move between
tabs. Under the board look the strip draws folder tabs, and a panel's sections
are cards on the same two-column grid as the shell's own.

By default every panel stays mounted and only the open one shows, so a panel
that fetches on `mounted()` fetches once, for all tabs, on page load. With
`lazyTabs` the shell mounts a `tab-<id>` slot only while its tab is open and
unmounts it when another tab opens: each visit mounts the panel afresh, and the
page loads one tab at a time. The panel element itself stays, so the strip and
its keyboard behaviour are the same either way.

A tab can hold its own strip, as PqBeheerPortaal draws "Portalen 3 | Auditlog 1284" inside a Klantportaal tab:

```js
tabs: [
  { id: 'general', label: 'Algemeen' },
  { id: 'portal', label: 'Klantportaal', tabs: [{ id: 'portals', label: 'Portalen', count: 3 }, { id: 'audit', label: 'Auditlog', count: 1284 }] },
]
```

The inner strip sits in the tab's panel, under its `tab-portal` slot, and each inner panel is the `tab-portal-portals` / `tab-portal-audit` slot. The address keeps the open inner tab (`?subtab=audit`), and `lazyTabs` mounts only the open inner panel.

```vue
<CnAdminSettingsShell app-id="launchpad" app-name="Launchpad" :tabs="tabs" lazy-tabs>
  <template #tab-templates><TemplatesPage /></template>
  <template #tab-operations><OperationsTab /></template>
</CnAdminSettingsShell>
```

## The fleet admin page

Every Conduction app's admin page (`/settings/admin/<app>`) is this shell with the same four tab props (Ruben, 29 Nov 2026; hydra change `admin-settings-tabs`, ADR-004 Settings). A page with more than one section puts each group of sections on a tab; the version card and the default slot are the first tab. Copy this and fill in the tabs:

```vue
<CnAdminSettingsShell
  app-id="myapp"
  app-name="My app"
  look="board"
  :tabs="tabs"
  tabs-variant="underline"
  tab-in-fragment
  lazy-tabs>
  <GeneralSettings />
  <template #tab-connections><ConnectionsTab /></template>
</CnAdminSettingsShell>
```

With `tabInFragment` the open tab is `/settings/admin/myapp#connections`: a link opens it, a reload keeps it, and Back and Forward move between the tabs a reader opened. The fragment is read once on mount, written with a new history entry per picked tab and followed on `hashchange`; Back to the address the page was loaded on (no fragment) opens the tab that was open on landing; a fragment that names no tab leaves the open tab as it is. `tabQueryKey` is not used while it is on; `tabStorageKey` still fills in when the fragment is empty. Sub-tabs (`tabs[].tabs`) keep `subTabQueryKey`.

## Board look

Under the board look the title is an h1 of 28px with the description under it, a labelled "Documentation" button (when `docUrl` is set) sits on the title row (admin pages draw no buildiq square), no documentation icon is drawn, and the sections lay out as cards in a two-column grid as wide as the content area. The `look` prop overrides the `cnLook` that `CnAppRoot` provides. A shell given `look="board"` itself carries the board class, so an admin page that no `CnAppRoot` wraps (Nextcloud mounts admin settings on their own) still takes the board look. With `breadcrumbs`, the path line ("Beheerinstellingen / Launchpad / Algemeen · geldt voor de hele organisatie") replaces the description. A `wide` section spans the grid and is not capped at NcSettingsSection's 900px.

An element that wraps sections takes no box of its own under the board look, so its sections become cards of the shell's grid. Give it the class `cn-settings-cards` when it lays out its own cards, such as two cards side by side on a one-column page.

## Translations

The shell and its version card register the library's translation catalogue for the user's language when the page has not done so yet. An admin page is its own webpack entry, and its chrome reads in the user's language even when that entry never calls `registerTranslations()`. Calling it in the entry as well does no harm.
