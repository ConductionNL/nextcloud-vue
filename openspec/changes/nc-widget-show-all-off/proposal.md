---
kind: code
---

# Proposal: nc-widget-show-all-off

## Summary

A board card that wraps a Nextcloud widget often draws its own header link to the rest ("Bestanden", "Postbus").
With `content.limit` the widget then draws a second link, "Show all", that the board does not have. KvK's
Dashboard board shows three recent files with only the header link; the widget listed seven.
`content.showAll: false` keeps the limit and leaves the "Show all" link out.

## Scope

- `src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue`: `showAll` (default true: today's behaviour).
- No manifest schema change: widget `content` is free-form. Every widget without `showAll: false` is unchanged.
