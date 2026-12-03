# Proposal: people-chosen-order

## Why
Board kvk/LpTeamLead "Team vandaag" lists seven colleagues in a chosen order (Sanne, Yusuf, Iris, Petra, Lotte,
Noor, Thomas) under "9 van 11 aanwezig". Live the widget lists the group by display name, so a `limit: 7` shows the
first seven alphabetically (two KCC colleagues among them), and its presence line counts present people among the
seven shown while its total counts all eleven ("0 van 11" can never become "9 van 11"). Coordinator fix list kvk
20261203-0634.

## What changes
Generic CnPeopleWidget behaviour:
- `content.order` (a list of uids) puts those people first, in that order, everyone else after them in the source's
  order. Without it the source's order stands (default unchanged).
- The presence line counts present people among everyone loaded while nobody searches, the same set its total
  already counts; a `limit` shortens the list, not the count. During a search it counts the matches, as before.
