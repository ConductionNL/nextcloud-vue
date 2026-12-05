# Design: widget-css-vars

- `widgetCssVars(vars)` in CnWidgetWrapper.vue filters the map: name matches
  `^--cn-widget-[a-z0-9-]+$`, value a string or number, trimmed non-empty, no
  `url(`, `expression(`, `;`, `{` or `}`.
- `wrapperStyles` merges the result after the existing border, radius and
  padding keys. Vue 2 sets `--*` style keys with `style.setProperty`.
- The host (launchpad) already passes the placement's `styleConfig` through,
  so a seed or the placement editor can set `cssVars` without a host change.
- Names in use by the kvk set (thematiq `css/token-overrides/kvk.css`):
  `--cn-widget-accent-color`, `--cn-widget-accent-width`,
  `--cn-widget-radius`, `--cn-widget-title-size`. The library documents the
  hook, not the names: they belong to the theme that reads them.
