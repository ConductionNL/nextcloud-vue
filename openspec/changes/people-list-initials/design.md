# Design

- The badge reuses `initialsOf()` (the avatars layout's initials), drawn as a span with `aria-hidden` because the
  name follows in the same link.
- `showFields.avatar: false` still hides the badge.
- Variables: `--cn-people-list-initials-size` (32px), `--cn-people-list-initials-bg`
  (`--color-primary-element-light`), `--cn-people-list-initials-fg` (`--color-primary-element-light-text`),
  `--cn-people-list-initials-font-size` (12px), `--cn-people-list-gap` (8px); board look:
  `--cn-people-list-row-padding` (10px 0), `--cn-people-list-name-size` (15px), `--cn-people-list-name-weight` (700),
  `--cn-people-list-sub-size` (13px).
- A host sets them per placement (launchpad `styleConfig.cssVars`).
