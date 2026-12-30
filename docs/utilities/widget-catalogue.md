# widgetCatalogue

Builds `CnWidgetPicker` cards from the widget registry (shared-widget-gallery REQ-SWG-012).

```js
import { widgetCatalogue } from '@conduction/nextcloud-vue'

const cards = widgetCatalogue({ surface: 'portal-page', host: 'public', alsoFrom: ['portal-mijn'] })
```

One card per registered type that has a `form` and is listed for `surface` (or a surface in `alsoFrom`); with
`include`, only those types. A card is `{ type, title, line, kind, icon, synonyms, size: {w, h}, miniature }`, read from
the entry's `displayName`, `description`, `kind` (default `content`), `icon`, `synonyms` and `defaultSize` (default 4 by 3).

A type listed only for an `alsoFrom` surface gets `unavailable: {reason: 'Not available here'}`; with `host: 'public'`
every type whose `public` is not `true` gets `unavailable: {reason: 'Not on a public page'}`. Unavailable cards are never
left out: they come after every available card, and the picker shows them grey with the reason.
