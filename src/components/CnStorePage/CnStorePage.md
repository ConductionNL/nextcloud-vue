## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `targets` | `Array\|Object\|null` | `null` | Where an install can go: `[{ id, label }]` or an `optionsFrom` source; the chosen id is sent as `target`. |
| `targetLabel` | `String` | `''` | The target picker's label; empty reads "Install into". |
| `activeTarget` | `String` | `''` | The active target: an id or a `@workspace.<key>` token. The picker starts on it and the list narrows to the items that fit it ("Fits: {target}", clearable). |
| `page` | Object | `{}` | The manifest page, for a host rendering the component directly; the flattened props win |
| `app` | String | `''` | The app id, the only app-specific value in the request URL |
| `kinds` | Array | the ADR-080 kinds | The kind quick-filters offered before the engine answers |
| `builtIn` | Array | `[]` | The app's own items, shown when no registry is configured |
| `shipped` | `Object` | `null` | The app's shipped packages (`config.shipped`), drawn under the board look while no registry is configured, in place of `builtIn`: `{ title, subtitle?, parts?, notice?, crumbs?, buttons?, aside? }`. Reads `/api/store/packages`. |
| `canInstall` | Boolean | `null` | Whether the app lets this viewer install; `null` falls back to administrators |
| `canPublish` | Boolean | `null` | Whether the app lets this viewer publish; `null` falls back to administrators |
| `publishRoute` | String, Object | `null` | Where Publish leads; without it there is no Publish button |
| `kindLenses` | Array | `[]` | Board look: extra lens chips per item kind, `[{ kind, label }]` (for example Connectors) |
| `categoryLenses` | Boolean | `false` | Board look: a lens per served `card.category`, with its count |
| `pageSize` | Number | `0` | Board look: cards per page, with a pager; 0 shows all |
| `banner` | Object | `null` | Board look: the register banner `{ settingsUrl?, settingsLabel?, installNote? }` over `registry: { name, url }` from the items response |
| `publishable` | Boolean | `false` | The app accepts a publish: Publish opens the publish dialog instead of following `publishRoute` |
| `sections` | Array | `[]` | More sources, each its own titled section under the registry results: `[{ id, title, description?, url, params?, itemsPath?, fields?, emptyLabel?, hideWhenEmpty?, actionLabel?, actionRoute? }]`. `url` is an app route; `actionRoute` (for example `/templates/{key}/use`) is where a card action goes, filled from the item; `itemsPath` names the list in the response (`results` by default); `fields` maps `key`, `title`, `description`, `category` and `version` onto item paths, and `fields.meta` lists item paths shown as chips on the card. With `queryParam` the search text goes to the route under that name instead of narrowing the cards in the browser. Also read from `page.config.sections`. |
| `mainSearch` | Boolean | `true` | Whether the page runs its own catalogue search against `/apps/<app>/api/store/items`. Set `false` on a page that only draws `sections`. Also read from `page.config.mainSearch`. |

See the component source for the title and description props.

## Board look: the store item fields (contract)

Under the board look a catalogue card reads these optional fields of each store item: `installed` (boolean, shows the "Installed" pill), `updateAvailable` (boolean, shows "Update"), `openUrl` (string, where the Open action of an installed item goes) and `icon` (a registered icon name for the 40px chip, a package icon otherwise), besides `title`, `typeName` or `kind`, `publisher`, `description` and `version`.

## Board look: the page around the cards

Under the board look the page has the following parts:
- **Header:** a CnPageHeader (h1) with the buildiq square and Publish. A `{count}` in the description is filled with the number of items the registry returned.
- **Lens row:** chips for All, Installed and Updates available, one per `kindLenses` entry, each with its count, and the search to the right.
- **Side column:** the installed items with their `installedVersion` and an Update pill, an Updates card, and an "Included with {app}" card naming the `builtIn` items.

The Updates card shows "Last checked" from the engine's `checkedAt` (an ISO date-time in the search response), the number of updates and Check now.

An item with `updateAvailable` and `installedVersion` reads "Version {installedVersion}, {version} is out" in its footer.

## Publishing from the page

With `publishable`, Publish opens `CnStorePublishDialog`. The dialog has these fields:
- a kind (the page's kinds);
- the local configuration of that kind, from `GET /apps/<app>/api/store/publishable?kind=` answering `{objects: [{schema, id, title}]}`;
- a title (the slug is made from it), a description, a version (1.0.0 by default) and a publisher.

It posts `{item, objects}` to `POST /apps/<app>/api/store/publish` and names the remedy for each outcome. OpenRegister's store plane decides who may publish and sends only the fields the app declared. After a publish the page searches again.

## Sections

A section card's action does not install anything itself. The page emits `section-select` with `{ section, item }` (the section id and the item as its route returned it), and the app performs the action, because install is not generalised (ADR-080 Decision 3). The card action shows only for a reader the app lets install. The page's search text narrows the section cards too, or is sent to the section's route when it declares `queryParam`. A section that cannot be read says so; one declared `hideWhenEmpty` with nothing to show is left out.
