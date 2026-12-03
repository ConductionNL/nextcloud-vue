# Design

CSS custom properties with today's values as fallbacks, read only under `.cn-calendar-widget__list--start`, so the
list, stacked and marked layouts and the chip agenda are untouched. A placement sets them through CnWidgetWrapper's
`styleConfig.cssVars` (they inherit into the widget body). The space between rows is a `margin-top` on every row after
the first, default 0.

| Variable | Fallback |
| --- | --- |
| `--cn-calendar-start-time-width` | 48px |
| `--cn-calendar-start-gap` | 12px |
| `--cn-calendar-start-row-padding` | 10px 0 |
| `--cn-calendar-start-row-gap` | 0 |
| `--cn-calendar-start-line-height` | 1.2 |
| `--cn-calendar-start-time-color` | inherit |
| `--cn-calendar-start-time-size` | 14px |
| `--cn-calendar-start-time-weight` | 600 |
| `--cn-calendar-start-text-gap` | 0 |
| `--cn-calendar-start-title-size` | 15px |
| `--cn-calendar-start-title-weight` | 600 |
| `--cn-calendar-start-place-size` | 13px |
