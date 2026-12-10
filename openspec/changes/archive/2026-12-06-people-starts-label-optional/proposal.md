# A people placement can leave out the start label

## Why
Board LpToday (zuiddrecht, also with `&ds=baarn`) lists each new colleague as a name over "Permits adviser · Permits
team" and nothing more. CnPeopleWidget in the New colleagues selection adds "Starts Thursday" for a person who has not
started yet, so Yasmina's line on the live Today page ends with a part the board does not draw (launchpad#3578's
measurement). Board LpIntranet does draw start dates from the same seed field, so the label cannot simply go: it has to
be a choice per placement.

## What changes
`content.showFields.starts: false` leaves the start label out, on its own line and in the joined line of
`fieldsOnOneLine`. Absent, or anything else, keeps today's behaviour: the label shows for a person who has not started.
It follows the rule `showFields` already has for the avatar and custom profile fields (shown unless switched off), so a
placement that lists `showFields` without a `starts` key keeps its label.
