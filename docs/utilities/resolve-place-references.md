# resolvePlaceReferences

`resolvePlaceReferences(paths)` resolves the Nextcloud references of several stored paths in one request, as the signed-in viewer, and answers an object of each path's reference (`null` when nothing resolved or the request failed). A Files address is resolved in its short form (see [canonicalPlacePath](./canonical-place-path.md)).

It uses `POST /ocs/v2.php/references/resolve`. The GET variant answers with `Cache-Control: private, max-age=3600, immutable`, so a browser shared by two users would show the second one what the first one resolved; a POST is never answered from that cache.

A page that shows many [CnPlaceLinks](../components/cn-place-links.md) lists resolves them all at once and passes the result in:

```js
const references = await resolvePlaceReferences(rows.flatMap((row) => row.links.map((link) => link.path)))
```

```vue
<CnPlaceLinks :model-value="row.links" :references="references" />
```
