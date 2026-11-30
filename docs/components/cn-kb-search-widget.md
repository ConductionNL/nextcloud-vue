# CnKbSearchWidget

A summary-driven **knowledge-base search** dashboard widget. Runs the
search through a **pluggable provider** (#91 Wave 3) and renders the
returned articles as a clickable list. Registered as the `kb-search`
dashboard widget type.

Two things drive the query:

1. The agent typing in the box (debounced 300 ms), and
2. — the reason it's a widget, not a plain box — a page **workspace
   context** key (`content.bindTo`, default `activeSummary`) another widget
   writes. When an interaction form sets `activeSummary`, this widget
   auto-searches that text, so the knowledge base follows the live
   conversation. Manual typing wins until the box is cleared.

## Pluggable providers

The search is delegated to a provider resolved from `content.provider`
against the library built-ins **merged with the consumer registry**
`CnAppRoot` provides (`kbSearchProviders` prop → `cnKbSearchProviders`
inject) — the same last-wins registry pattern as column formatters.

- The library ships ONE built-in, **`default`** — the endpoint search: GET
  `content.endpoint` (default the OpenRegister xWiki leaf
  `/apps/openregister/api/integrations/xwiki/search`) with the query param
  plus optional `space` / `tags` / `limit`.
- An app talking to a bespoke KB (the **xwiki proxy**, an external KB API)
  registers its own provider key on `CnAppRoot`. **The xwiki client stays
  app-side** — the library ships the seam, not the client.

A provider is `{ async search(query, opts) => article[], externalOpen? }`;
an article is `{ id?, title, url?, summary?|excerpt?|body? }`. Providers
**reject** on failure so the widget shows its unavailable fallback (never a
partial list).

```js
// app-side registration
createApp(App).use(...).provide(...) // or:
<CnAppRoot :kb-search-providers="{ xwiki: myXwikiProvider }">
```

## Config

```jsonc
{
  "widgetKey": "kb-search",
  "content": {
    "provider": "xwiki",            // registry key (default "default")
    "space": "Support",             // provider-specific filters
    "tags": ["printer", "network"],
    "endpoint": "/apps/openregister/api/integrations/xwiki/search", // default provider
    "queryParam": "q",
    "bindTo": "activeSummary",      // workspace key to auto-search
    "minChars": 3,
    "limit": 8,
    "externalOpen": true,           // result links open in a new tab
    "placeholder": "Search the knowledge base", // board look only
    "suggestFrom": "@object.topic",  // or { register, schema, filter?, sort?, path }
    "suggestLimit": 2,
    "suggestCaption": "Found on the subjects of this conversation",
    "suggestSnippets": true,
    "unavailableFallback": "Knowledge base is not configured."
  }
}
```

In the board look (a page or app with `look: "board"`) the field carries a
search icon and a placeholder (`placeholder`, else the label), its label is
read by assistive technology only, and the typing hint is left out: the
side-card search of PqKlant and PqOrganisatie "Kennisbank".

`suggestFrom` searches on load for a text the page gives: a token path into
the page record (`@object.<path>`, `@context.<name>.<path>`), or the field at
`path` of the first record a query finds (`filter` takes the shared tokens,
`@objectId` among them; `sort` is `{ field, dir }`). The best `suggestLimit`
matches (2 by default) show under the empty field. Without a text, a match or
a knowledge base nothing shows. Client page "Kennisbank": the subject of the
client's most recent open ticket or contact moment.

`suggestFrom` can also be a list of sources, such as the subjects of a contact moment
(`["@object.subject", "@object.secondSubject"]`). Every source with a text is searched; the matches are merged one
subject at a time (the first match of each, then the second, ...), each article once, up to `suggestLimit`. When a
value an `@object.<path>` source reads changes, the widget suggests again, so the articles follow the subject the agent
saves during a call. `suggestCaption` is a line above the suggestions, through the host app's translate ("Found on the
subjects of this conversation"); `suggestSnippets: true` shows each suggestion's snippet under its title.

`externalOpen` defaults to the provider's own `externalOpen` flag and is
overridable per widget. `unavailableFallback` replaces the default
"Knowledge base unavailable" message.

## Reference (auto-generated)

import GeneratedRef from './_generated/CnKbSearchWidget.md'

<GeneratedRef />
