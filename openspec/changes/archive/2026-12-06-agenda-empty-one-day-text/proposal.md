# An empty one-day agenda says "today or tomorrow"

## Why
Live check of launchpad's kvk KCC page (kvk/Dashboard, "Agenda" with `daysAhead: 1`, as esmee.vos, Nextcloud 34, Dutch):
with no events the card read "Geen afspraken in de komende 1 dagen" ("No events in the next 1 days"), a plural with
one. The kvk registratie and team lead pages use `daysAhead: 1` too. A look-ahead of 1 covers today and tomorrow
(`computeRange`: from today 00:00 to tomorrow 23:59).

## What changes
- CnCalendarWidget `emptyMessage`: `daysAhead: 1` reads "No events today or tomorrow" (nl "Geen afspraken vandaag of
  morgen"). 0 keeps "No events today", 2 and more keep "No events in the next {n} days".
- l10n: the new key in en and nl, the two catalogues that carry the sibling "No events today".
