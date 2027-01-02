import GeneratedRef from './_generated/CnPlaceLinks.md'

# CnPlaceLinks

The links of an object to places in the same Nextcloud: a Launchpad board, a Deck board, a Files folder, an app page or any other page of the instance. An agenda item or a case uses it to keep the places it is discussed from one click away.

Each link is `{ label, path, newTab }`. The `path` is relative to the web root, so the link keeps working under every address the instance answers on. The component stores nothing: it emits the new list and the parent saves it. The server decides which addresses it accepts, so a link to another site comes back as a refusal from the save.

## Usage

```vue
<!-- Read-only -->
<CnPlaceLinks :model-value="item.links" />

<!-- Editable, saved by the parent -->
<CnPlaceLinks v-model="item.links" :editable="canEdit" :max="20" />
```

## Behaviour

- A link whose target a Nextcloud reference provider knows is shown as that provider's preview. The references of one list are resolved in one uncached request, as the signed-in viewer. A page that shows many lists resolves them once with [resolvePlaceReferences](../utilities/resolve-place-references.md) and passes the answer as `references`.
- The preview never sees the host app's router, so an app router with a catch-all route cannot turn an instance link into an in-app route. Addresses are built with `generateUrl` ([placeLinkHref](../utilities/place-link-href.md)).
- A link no provider knows is a plain link showing its label (or its path when it has no label).
- A link the viewer may not open keeps its plain link and gets a "No access" mark.
- A link opens in the same tab unless `newTab` is set. Every link also offers "Open in new tab".
- With `editable`, "Add link" opens Nextcloud's link picker, and an address can be pasted instead. The label and the new-tab option change in place, and a link can be removed. Adding stops at `max` links.
- A picked or pasted address of this instance is stored as a path relative to the web root, a Files address in its short form `/f/<id>` ([canonicalPlacePath](../utilities/canonical-place-path.md)). An address of another site is passed on unchanged, for the server to refuse.
- A picked or pasted link without a label is stored with the title Nextcloud resolves for it, so the label does not depend on a lookup when the list is shown. A stored label that only repeats the path shows the resolved title.
- A path the list already holds is not added a second time.
- `resolveReferences` set to `false` skips the reference lookup and shows plain links only.
- `previews` set to `false` shows a resolved link as a plain link with its title (and its "No access" mark) instead of the provider's preview, for a dense list such as an agenda.

<GeneratedRef />
