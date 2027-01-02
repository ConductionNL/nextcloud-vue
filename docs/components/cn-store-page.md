---
sidebar_position: 16
---

# CnStorePage

Browse a remote OpenRegister registry for shareable items, and install one into this
instance. When no registry is configured, the page shows the items the app ships itself.

Mounted automatically by `CnPageRenderer` when a manifest page declares `type: "store"`
(ADR-080, ADR-114 Decision 4). `CnPageRenderer` flattens the page `config` into props, so
every key below can be written in the manifest.

**Wraps**: `NcTextField`, `NcButton`, `NcLoadingIcon`, `NcNoteCard`, `NcEmptyContent`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `app` | String | `''` | The app id. The only app-specific part of the request URL (`/apps/<app>/api/store/items`). Empty means no request and the not-configured note. |
| `title` | String | `''` | Page heading. Falls back to the page title, then to "Marketplace". |
| `description` | String | `''` | Lead paragraph: what this app's marketplace offers. |
| `kinds` | `Array<string>` | ADR-080 vocabulary | Kind quick-filters. Kinds the engine serves win over this prop. |
| `builtIn` | `Array<object>` | `[]` | Items the app ships itself, shown when the registry is not configured, does not answer, or offers nothing. Items the engine serves win over this prop. Each item's `title` and `description` go through the app's translate, so a manifest writes them in English and the app's catalogue translates them. |
| `shipped` | `Object` | `null` | The app's shipped packages (`config.shipped`), drawn under the board look while no registry is configured, in place of `builtIn`: `{ title, subtitle?, parts?, notice?, crumbs?, buttons?, aside? }`. Reads `/api/store/packages`. |
| `canInstall` | `Boolean\|null` | `null` | Whether the signed-in user sees Install on the remote cards, as the app resolved it. `true` shows it, `false` hides it from everyone, administrators included. `null` keeps the default: administrators only. |
| `targets` | `Array\|Object\|null` | `null` | Where an install can go (`config.targets`): `[{ id, label }]`, or a source in the `optionsFrom` shape (`{ register, schema, valueField?, labelField? }` or `{ url, ... }`), such as the app's worlds. With targets the page shows a picker (the first target chosen) and the install body is `{ "target": "<id>" }`; without any the install is sent as before. |
| `targetLabel` | `String` | `''` | The picker's label, through the app's translate; empty reads "Install into". |
| `activeTarget` | `String` | `''` | The active target (`config.activeTarget`): a target id, or a `@workspace.<key>` token (trailing `?` allowed) read from the app's workspace context, such as `@workspace.activeWorld?`. With one, the install picker starts on it and the list narrows to the items that fit it, shown as "Fits: &lt;target&gt;" with Clear all. An item fits unless the engine reports it installed only into other targets. Empty, or a token that resolves to nothing, shows every item. |
| `canPublish` | `Boolean\|null` | `null` | Whether the signed-in user sees Publish, as the app resolved it. `null` means administrators only. Needs `publishRoute` as well. |
| `publishRoute` | `String\|Object` | `''` | Where Publish takes the user. A string is a route name; an object is a vue-router location. Empty means no Publish button. |
| `page` | Object | `{}` | A whole manifest page, for a host that renders the component directly. The flattened props win. |
| `kindLenses` | Array | `[]` | Extra lens chips under the board look, one per item kind (`[{ kind, label }]`); the label goes through the app's translate. |
| `categoryLenses` | Boolean | `false` | Board look: one lens per category the served items carry (`card.category`, a string or a list), sorted, with its count. |
| `pageSize` | Number | `0` | Board look: cards per page with a Previous / Page x of y / Next pager; 0 shows them all. |
| `banner` | Object | `null` | Board look: the register banner, `{ settingsUrl?, settingsLabel?, installNote? }`. Names `registry: { name, url }` from the items response, its address, Last checked and Connected / Not reachable; the install note for whoever may not install; without a register a line that none is connected with a link to `settingsUrl`. |
| `publishable` | Boolean | `false` | The app accepts a publish at `/api/store/publish`: Publish opens the publish dialog instead of following `publishRoute`. |
| `sections` | Array | `[]` | More sources, each its own titled section under the registry results: `[{ id, title, description?, url, params?, itemsPath?, fields?, emptyLabel?, hideWhenEmpty?, actionLabel?, actionRoute? }]`. `url` is an app route; `actionRoute` (for example `/templates/{key}/use`) is where a card action goes, filled from the item; `itemsPath` names the list in the response (`results` by default); `fields` maps `key`, `title`, `description`, `category` and `version` onto item paths, and `fields.meta` lists item paths shown as chips on the card. With `queryParam` the search text goes to the route under that name instead of narrowing the cards in the browser. `fields.available` names an item path: an item where it reads `false` keeps its card without the action and shows `unavailableLabel`. `setupNote` (`{ text, linkLabel?, linkRoute? }`) is drawn in place of a section that `hideWhenEmpty` leaves out. `notes` (`[{ when, equals?, unless?, text, type? }]`) are drawn above the cards after a read: a note shows when the answer's `when` path is truthy (or equals `equals`) and its `unless` path is not; a section showing a note is not left out by `hideWhenEmpty`. `badges` (`[{ when, equals?, unless?, label }]`) add a pill to each card whose item meets the same kind of condition. Also read from `page.config.sections`. |
| `mainSearch` | Boolean | `true` | Whether the page runs its own catalogue search against `/apps/<app>/api/store/items`. Set `false` on a page that only draws `sections`: no request goes to that route, and the kind chips and the empty state of the catalogue are left out. Also read from `page.config.mainSearch`. |

The engine stamps the chosen target only where the app's manifest declares it: `store.installTarget: { "property": "setting", "schemas": ["larping_skill"] }` writes the id into `setting` on every installed object of those schemas (manifest schema 2.196.0). A `target` the manifest does not declare is refused by the engine.

Where each item is installed comes from the engine: a store search that answers `installed` (item slug to target ids, `""` for an install without target) puts "Installed in &lt;targets&gt;" on the card, each target named by its label from `targets`. A whole install adds its target at once. Without `installed` no card shows the line.

## Who sees Install and Publish

The page does not know your app's groups. Your app resolves who may install and who may
publish, and passes the answer as `canInstall` and `canPublish`.

- Pass nothing and the page behaves as it always did: administrators see Install, nobody
  sees Publish.
- Publish only renders when you also set `publishRoute`. Publishing is your app's own
  surface, like install (ADR-080 Decision 3): what a publish sends, and which checks run
  before it, differ per app. The button navigates there and sends nothing itself.

:::caution Visibility is not authorization
`canInstall` and `canPublish` hide or show a button, nothing more. Your install and
publish endpoints must enforce the same rule on the server, for example with
`ActionAuthService::requireAction()` (ADR-023). A user can always call an endpoint without
the button.
:::

A manifest cannot compute a per-user answer by itself, so the app writes it into the page
config at boot, from its initial state:

```js
// main.js: learniq resolves both answers server-side from its action matrix
const storeAccess = loadState('learniq', 'storeAccess', {})
for (const page of manifest.pages.filter((p) => p.type === 'store')) {
	page.config = {
		...page.config,
		canInstall: storeAccess.install === true,
		canPublish: storeAccess.publish === true,
		publishRoute: 'CoursePackageExport',
	}
}
```

An older library version ignores the three keys (they fall through as attributes), so an
app can write them before it upgrades and keep the administrator default until then.

## Manifest configuration

```jsonc
{
  "id": "Store",
  "route": "/store",
  "type": "store",
  "title": "Marketplace",
  "config": {
    "app": "learniq",
    "title": "Marketplace",
    "description": "Find courses other schools share and install your own copy.",
    "publishRoute": "CoursePackageExport"
  }
}
```

## Endpoints it calls

| Method | Path | When |
|--------|------|------|
| GET | `/apps/<app>/api/store/items?q=&kind=` | On mount, on search and on a kind filter. |
| POST | `/apps/<app>/api/store/items/<slug>/install` | When the user chooses Install. The page renders the per-component report the app returns. |

Discovery runs through OpenRegister's `GenericStoreService`, so the SSRF guard, the
redirect refusal and the registry token stay on the server.

## Board look

Under the board look the catalogue cards lay out on the same 260px track and take the screens' shape: a 40px icon chip (`card.icon`, else a package), the title, "&lt;kind&gt; · &lt;publisher&gt;", a state pill ("Installed" when `card.installed`, "Update" when `card.updateAvailable`), the description, and a footer with the version and one named action: Open (`card.openUrl`), Install or Update. Install and Update stay hidden when the viewer may not install.

### Marketplace item fields the board look reads (contract)

`installed` (boolean, "Installed" pill), `updateAvailable` (boolean, "Update" pill and action), `openUrl` (string, target of Open for an installed item) and `icon` (registered icon name for the icon chip; a package icon without it).

## Sections

A section card's action does not install anything itself. The page emits `section-select` with `{ section, item }` (the section id and the item as its route returned it), and the app performs the action, because install is not generalised (ADR-080 Decision 3). The card action shows only for a reader the app lets install. The page's search text narrows the section cards too, or is sent to the section's route when it declares `queryParam`. A section that cannot be read says so; one declared `hideWhenEmpty` with nothing to show is left out, unless it declares a `setupNote`, which is drawn in its place with a button to `linkRoute`. A manifest cannot know who may do that setup, so the app writes `setupNote` into the section at boot only for that reader, the same way it writes `canInstall`. An item whose `fields.available` path reads `false` (for example a GitHub repository without a readable descriptor) keeps its card, loses the action and shows `unavailableLabel` (default "Not available"). A section's `notes` let its route's answer carry a hint the cards cannot: Buildiq's GitHub section declares one on `rateLimited`, and a second on `rateLimited` unless `credentialUsed` that points to the credentials settings, and one on `outcome` equal to `unreachable`. A note shows only after a read that succeeded with an object answer; its `type` is `info` unless it names `warning`, `error` or `success`.

Once an item of any section carries a category (`fields.category`, `category` by default), the page shows one "Filter by category" select beside the search, listing every category the sections' items carry. The chosen category narrows the cards of every section, and clearing it shows them all again. Each section reports its categories after every read, so a server-side search can change the list; a chosen category stays in it while no item carries it.
