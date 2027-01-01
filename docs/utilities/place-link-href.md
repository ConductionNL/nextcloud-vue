# placeLinkHref

`placeLinkHref(path)` gives the address the browser opens for a stored path of [CnPlaceLinks](../components/cn-place-links.md). A page path goes through `generateUrl`, so it gets `/index.php` on an instance without pretty URLs; a path to a PHP entry point such as `/remote.php/…` or `/index.php/…` only gets the web root. A path that is not on this instance (another site, `//host`, `javascript:`) gets `null`.

```js
placeLinkHref('/f/28781') // '/index.php/f/28781' without pretty URLs, '/f/28781' with them
```
