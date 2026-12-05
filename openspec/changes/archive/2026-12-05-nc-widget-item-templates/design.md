# Design: nc-widget-item-templates

- Content options, not props: the widget is configured through its persisted `content`, like `itemLayout` and `limit`.
- Reuse `firstFilled` / `fillTemplate`: the same token syntax and formats as object-list columns, so a manifest author
  learns one language. A template that does not fill falls through to the next; a title falls back to the item title.
- `since` is derived only from a numeric `sinceId` of 9 to 11 digits (seconds between 1973 and 5138); any other
  `sinceId` (an opaque cursor) leaves `since` empty, so a template using it does not fill.
- Templates write the API list's rows, so they skip the native callback (as `limit`, `excludeApps` and `itemLayout` do).
- Generic: nothing names an app or a demo. A demo sets the templates in its dashboard placement.
