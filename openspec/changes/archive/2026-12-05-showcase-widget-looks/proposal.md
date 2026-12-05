# Showcase widget looks: counter square, fixed value, day plan, link cards

## Why

The launchpad demo showcases are pixel-compared against their LpDemo boards
(design-system #1237, #1239) and fail on four things the library cannot draw
(launchpad REVIEW 71, gaps G1, G2, G5, G13):

- the counters draw their icon in a 40px rounded square left of the label and
  the number; the board look only has an 18px glyph, a circle at the end or a
  circle on top;
- a showcase counter has no data source, so it shows a dash where the board
  shows 14 or 3;
- the day plan shows a start time in a narrow column beside a bold title; the
  list layout shows a time range in a 96px column;
- the Kennisbank links are cards with the icon in a square beside a bold label
  and the address under it; the card layout puts the icon above the label.

## What changes

- `CnStatWidget`: `content.iconPlacement: "start"` under the board look draws
  the icon in a 40px square (`cn-kpi-card__badge--start`) before the body.
- `CnStatWidget`: a tile without a source shows `content.staticValue` when it
  is a number.
- `CnCalendarWidget`: `content.agendaLayout: "start"`.
- `CnLinksWidget`: `content.linkLayout: "card-row"`, offered in the form as
  "Card with address".
- All opt-in; a placement without the new keys renders as before.
