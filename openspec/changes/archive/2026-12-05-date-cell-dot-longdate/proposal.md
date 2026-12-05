# Date cell dot marker and long date in due labels

## Why
A team lead's "Termijnen in gevaar" table draws each term as a status line: an 8px dot in the tone colour, then the
text in 13px/500 ("22 dagen te laat", "vandaag", "3 december"). The `date` cell could colour the text but not lead it
with a dot, and a due label could only write the short date ("3 dec").

## What changes
- The `date` cell widget takes `widgetProps.marker: 'dot'`: an 8px dot in the text colour before the date, 13px/500,
  tunable with `--cn-cell-date-dot-size`, `-gap`, `-font-size`, `-font-weight`. Without it the cell is unchanged.
- The `due` labels (`overdueLabel`, `upcomingLabel`, `todayLabel`) fill `{longdate}` with the month written out
  ("3 december"), next to the existing `{date}` ("3 dec"). A label without the token is unchanged.

Both are opt-in, so no existing page changes.
