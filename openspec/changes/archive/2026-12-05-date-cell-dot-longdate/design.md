# Design

- `dateMarkerClass` (computed) returns `cn-cell-renderer__date--dot` for `widget: 'date'` with `widgetProps.marker:
  'dot'`; it is added to both the `due` and the plain date element. The dot is a `::before` with `currentColor`, so it
  follows the variant tone (error, warning, muted) without extra rules. The rule uses two classes, so it outranks the
  600 weight of a toned date.
- `withDate` in `dueText.js` fills `{longdate}` through `formatLongDate` (fillTemplate.js), the formatter `{x|longdate}`
  templates already use: same locale, year added outside the current year.
