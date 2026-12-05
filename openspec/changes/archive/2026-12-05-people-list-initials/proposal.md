# People list initials

## Why
Boards draw a team list (who is in today) as rows that start with a filled initials badge, the name at weight 500,
the role as a muted line and the presence at the end, with 9px above and below each row. The people widget's list
layout always draws the profile picture and its board look fixes the row padding and type sizes, so a page that
wants the badge and the lighter row cannot get it by configuration.

## What changes
- `content.listAvatar: 'initials'` (list layout only, default `'image'`) starts each row with an initials badge
  instead of the profile picture. Badge size and colours are CSS variables.
- The list row gap and, in the board look, the row padding and the name and meta type sizes read CSS variables
  whose defaults are today's values.

## Impact
Opt-in. Every existing page renders the same.
