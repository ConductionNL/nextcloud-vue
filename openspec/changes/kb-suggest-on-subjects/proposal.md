---
kind: code
---

# Proposal: kb-suggest-on-subjects

## Summary

On a call screen the knowledge base should already show the articles for what the caller is calling about, before the
agent types: "found on the subjects of this conversation". A contact moment can carry more than one subject (a main and
a second subject). `kb-search` suggests from one text today (`suggestFrom`), loaded once.

- `suggestFrom` takes a list of sources. Each source's text is searched; the matches are merged one subject at a time,
  each article once, up to `suggestLimit`.
- The suggestions follow the record: when a value an `@object.<path>` source reads changes, the widget suggests again.
- `suggestCaption` is a line above the suggestions saying why they show; `suggestSnippets` shows each suggestion's
  snippet under its title, as the search results do.

Generic: the source fields, the caption and the knowledge base are configuration.

## Scope

`CnKbSearchWidget`, `docs/components/cn-kb-search-widget.md`, tests. The widget's content is not schema-validated per
key (widget content is free-form in the manifest schema), so the schema does not change.
