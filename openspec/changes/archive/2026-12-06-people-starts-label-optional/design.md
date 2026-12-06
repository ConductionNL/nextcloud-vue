# Design

- `startsLabel(user)` returns '' when `showFields` is an object whose `starts` is `false`. Both the separate line and
  `oneLineOf()` already read `startsLabel()`, so one check covers both layouts.
- Default on, unlike role/organisation/email/phone (which show only when set `true`): turning it into an opt-in would
  silently drop the label from every existing New colleagues placement that lists `showFields`.
- No new prop, no CSS. The form does not offer it yet; a placement sets it in its content JSON.
