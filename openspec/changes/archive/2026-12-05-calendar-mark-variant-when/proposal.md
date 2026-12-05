# A marked agenda row can take its bar colour from what the event is

## Why
An agenda beside a row-marked work list (agendaLayout 'marked') marks every row in the calendar colour. Boards colour
the bar by the kind of appointment: a counter visit in one colour, a call back in another, a meeting in the default.
That kind lives in the event's place or title, not in its calendar.

## What changes
CnCalendarWidget reads `content.markVariantWhen`: a list of `{ field: 'location'|'title', contains, variant }`. The
first rule whose field contains the text (case-insensitive) colours the bar with `--cn-calendar-mark-<variant>`, else
`--cn-row-mark-ok`. Unmatched rows and placements without the key behave as before.
