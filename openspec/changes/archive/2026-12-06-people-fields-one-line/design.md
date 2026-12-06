# Design

- Computed `fieldsOnOneLine` (list layout and `content.fieldsOnOneLine === true`) and method `oneLineOf(user)`, which
  reuses `shows()` and `startsLabel()`, so `showFields` and the new-colleagues start label behave as on separate lines.
- One `<span class="cn-people-widget__sub cn-people-widget__sub--one-line">`; it inherits the sub line's size,
  colour and ellipsis. No new CSS.
- When nothing would show the row falls back to the default lines (which then show nothing either).
