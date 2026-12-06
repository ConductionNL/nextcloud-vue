# Design

`badgePosition: 'below'` adds `cn-status-list__item--badge-below` on the row and renders two `cn-status-list__line`
blocks instead of `__main` + end badge; the actions slot stays last. The due span gets `--end` (end of the first line,
small, maxcontrast) and `--soon` for today/tomorrow in relative mode. Day distance is computed in UTC between two
`YYYY-MM-DD` strings so time zones and DST do not shift it. Relative words come from `Intl.RelativeTimeFormat`
(`numeric: 'auto'`) in the reader's language, so no new l10n keys.
