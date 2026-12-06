# A status list can put the pill under the title and write due dates relative to today

## Why
Board LpToday (zuiddrecht, also with `&ds=baarn`) draws "My work packages" as two-line rows: the title with the due
date at the end ("today", "tomorrow" in bold amber, "Fri 27 Nov", "4 Dec"), then the status pill and the project.
CnStatusList draws one block per row with the pill at the end and "Due {date}" in the detail line, so a widget
cannot reach the board (compdiff zuiddrecht-baarn 20261206-0013, card "My work packages": structure differs).

## What changes
- `badgePosition` prop: `end` (default, today's row) or `below` (title + due on the first line, pill + detail on the
  second; row padding and line gap themable through `--cn-status-list-row-padding` / `--cn-status-list-line-gap`).
- `dueFormat` prop: `label` (default, "Due {date}") or `relative` (the reader's "today" / "tomorrow" via
  `Intl.RelativeTimeFormat`, marked soon in `--cn-status-list-due-soon-color`, falling back to the warning text colour;
  a weekday and date within the week; a date after that). An overdue item keeps "Overdue since {date}".

## Impact
Both props default to today's look, so every existing list is unchanged. No new catalogue strings (Intl words).
Launchpad's work packages widget passes them from placement content in a follow-up.
