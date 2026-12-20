# Proposal: stat-limit-remaining

## Why

Ruben, 20 Dec 2026: "a KPI showing how many hours I have booked this week and how many I should still book to fill my
week". The hours live in humaniq (TimeEntry, EmploymentContract.hoursPerWeek); the card is a Launchpad stat tile on
the conduction Vandaag board. Three things a stat tile could not say in configuration:

1. "This week": the filter tokens stop at months (`@monthStart`, `@nextMonthStart`).
2. "Still to book": a limit draws as "/ 40", the whole target, never what is left of it.
3. "Your contract hours, or 40": a `limitSource` count with no record (no contract on file) leaves the limit out, and a
   static `limit` beside it was ignored.

## What changes

- Filter tokens `@weekStart` and `@nextWeekStart`: Monday of the current and the next ISO week, local time, `YYYY-MM-DD`.
  `{ gte: '@weekStart', lt: '@nextWeekStart' }` is "this week".
- `content.limitStyle: "remaining"`: the quieter "/ n" shows `limit - value`, never below 0, and reaching the limit
  does not tint the tile ("32 / 8").
- With `limitSource` and a static `limit`, a count of none (null or 0, once read) falls back to the static `limit`.
- Without these keys a tile is as before.

No app is named in the library: the humaniq schema and the card's filters are configuration in Launchpad's template.
