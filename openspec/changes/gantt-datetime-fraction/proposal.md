# Gantt datetimes keep their fraction when a bar moves

A bar whose stored start is `2026-01-05T09:30:15.250` lost its fractional seconds when it was moved a day: `storedDateOf` wrote `2026-01-06T09:30:15`. A move now changes only the day, and the fraction stays as it was stored, at the digits it was stored with.

The change also writes down two behaviours the Gantt view already has and the spec did not say: a datetime without an offset keeps its own day when the bar is read and moved, and a touch drag that the browser cancels puts the bar back.

Source: review findings on ConductionNL/nextcloud-vue#3901, story ConductionNL/nextcloud-vue#3902.
