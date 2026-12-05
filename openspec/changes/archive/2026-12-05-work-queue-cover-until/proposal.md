# Proposal: work-queue-cover-until

## Why

dossiq's handler-substitution spec (REQ "Active substitution MUST route the absent handler's workload to the waarnemer")
marks each covered item "Voor Jan, tot" and the last day of the substitution, as board DqAssignedToMe draws
"Voor Esra Demir, tot 2 nov". CnWorkQueue, which draws dossiq's personal queue, prints "Covering for {person}" with the
absentee's user id and no date, so the waarnemer cannot see whose work it is by name, nor until when they hold it.

## What changes

- A queue item may carry `coveredForName` (the absentee's display name) and `coveredUntil` (the cover's last day,
  `YYYY-MM-DD`). A covered item with a readable `coveredUntil` reads "For {person}, until {date}" (nl "Voor {person},
  tot {date}"), the date in the board's short form (`formatBoardDate`). Without it the item reads "Covering for
  {person}" as before. The person is `coveredForName`, else `coveredFor`.
- No change for an item that is not `covered`, nor for a server that sends neither key.
