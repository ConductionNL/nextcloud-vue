# The people widget can draw a row of initials

## Why
Board kvk/LpStart closes with a one-row team strip: title, "11 collega's, 9 aanwezig", then a row of nine overlapping
34px round initials badges (2px white ring, 6px overlap; the signed-in user in the primary colour, the team lead in the
highlight colour, everyone else light). The people widget only has `card`, `grid` and `list`, so the live strip is a
184px list of rows.

## What changes
- `content.layout: 'avatars'` on CnPeopleWidget: one wrapping row of overlapping initials badges, each a link to the
  profile with the name as title; the presence line (when asked for) sits left of the row.
- The signed-in user's badge is marked `--me`; uids listed in `content.highlightUsers` are marked `--highlight`.
- CSS variables with defaults: `--cn-people-avatars-size` (34px), `--cn-people-avatars-overlap` (6px),
  `--cn-people-avatars-ring` (`--color-main-background`), `--cn-people-avatars-bg` / `-fg` (primary light),
  `--cn-people-avatars-me-bg` / `-fg` (primary), `--cn-people-avatars-highlight-bg` / `-fg` (`--color-warning`).
- CnPeopleWidgetForm offers "Avatar row" (nl "Rij met avatars").

Neutral: every other layout and the default (`grid`) are unchanged.
