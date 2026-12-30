# A people list can put a person's fields on one line

## Why
Board LpToday (zuiddrecht, also with `&ds=baarn`) lists each new colleague as a name over one grey line
"Permits adviser · Permits team". CnPeopleWidget's list layout draws the role and the organisation as two lines, so
the rows grow and the card no longer matches the board (compdiff zuiddrecht-baarn LpToday "New colleagues").

## What changes
A list placement option `content.fieldsOnOneLine` (boolean, default absent = one line per field). When true the
role, the organisation and the start label are joined with " · " on one line; email and phone are left out. Card and
grid layouts ignore it.
