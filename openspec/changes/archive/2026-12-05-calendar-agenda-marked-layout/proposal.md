# Calendar widget: a marked agenda list (start time in the title, a coloured row bar)

## Why
compdiff kvk/Dashboard (local measure 20261202-0756), card "Agenda": content.firstRowInsetLeft 23 on the board, 81 on
live. The board draws each event like the row-marked work items beside it: a bar at the row's start, the start time
opening the bold title ("09:30 weekstart team registratie"), the place below. CnCalendarWidget's list layouts all put
the time in a column of its own.

## What changes
- `content.agendaLayout: 'marked'` (new value; every existing value draws as before): no time column; each row gets a
  bar in the event's calendar colour (theme `--cn-row-mark-ok` without one) at its start, on the same
  `--cn-row-mark-width / -gap / -inset` variables CnDataTable's `rowMark` uses; the title opens with the start time
  (`formatStart`: a later day adds its weekday), the place below; no day headings.
- Launchpad configures it per placement (the kvk KCC page's Agenda); nothing is named after a demo.
