# Design: nc-widget-marked-rows

- Option value, not a new prop: the widget is configured through its persisted `content`, like `limit` and `itemTones`.
- Marked forces the API list, as `limit` and `excludeApps` do, because a native callback replaces the body.
- The bar is straight (radius 0) and its colour is a CSS variable, so a theme or a placement's `styleConfig.cssVars`
  sets it; no colour is hardcoded.
- Selectors are scoped under `.cn-nc-widget-widget` so they win over the board-look row padding.
