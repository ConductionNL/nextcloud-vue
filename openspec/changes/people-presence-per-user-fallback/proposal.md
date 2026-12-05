# People presence when user enumeration is limited

## Why

The people widget reads presence from the user_status app's list
(`GET /ocs/v2.php/apps/user_status/api/v1/statuses`). Nextcloud answers that
list with nothing whenever user enumeration is off or limited to the reader's
groups or phone book (`StatusService::findAll`). An organisation that limits
the colleague finder to its own groups therefore sees every colleague as
"Offline", even with a status message set ("Team vandaag" on a team lead page).

## What changes

- When the list answers nothing, `CnPeopleWidget` reads the status of each
  listed person not known yet one by one
  (`GET .../statuses/{userId}`, which Nextcloud answers per user id), at most
  100 people, each answer cached for 60 seconds and read again on Refresh.
  A person without a status (404) stays offline.
- A list that answers anything is used as before; nothing is read one by one.
- `peopleStatus.js` exports `fetchUserStatusesOf(uids, force)` and
  `MAX_SINGLE_READS`.

Default behaviour for an instance with open enumeration is unchanged.

## Follow-up: the other status readers

`utils/nextcloudDirectory.js` `fetchStatuses` read the same list for the
`team-workload` widget ("Team vandaag" on a work-queue page) and the `users`
index source (a group's members with "today"), so both showed everyone as
absent under limited enumeration too. They now take the same fallback:
`fetchStatusesOf(axios, userIds)` reads the listed people one by one (at most
`MAX_STATUS_READS` = 100) when the list answers nothing; `fetchStatuses(axios,
userIds)` does so itself when given the ids. A failed list read (user_status
app off) reads nobody one by one.
