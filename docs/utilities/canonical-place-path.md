# canonicalPlacePath

`canonicalPlacePath(path)` gives the short form of a Files address, the form Nextcloud's file reference provider recognises. An address copied from the Files address bar (`/apps/files/files/<id>?dir=…`), one with `?fileid=<id>` or `?openfile=<id>`, and `/index.php/f/<id>` all become `/f/<id>`. Any other path comes back unchanged.

```js
canonicalPlacePath('/apps/files/files/28781?dir=/MT') // '/f/28781'
canonicalPlacePath('/apps/deck/board/3') // '/apps/deck/board/3'
```

[CnPlaceLinks](../components/cn-place-links.md) applies it to every link it adds and resolves.
