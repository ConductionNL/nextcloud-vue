# Design
- The condition is evaluated with `ruleHolds` from `utils/rowClassRules.js`, so `mutedWhen` reads exactly like a
  `rowClass` rule's `when` (one condition, or a list that holds when all hold; an empty list never holds).
- Muted wins over the date state: a paused row is grey even when its date is past.
- `dueStateForRow` is untouched; board cards and other due-rule readers keep their three states.
- Colour is a CSS variable with a theme default, so a token set can restyle it without code.
