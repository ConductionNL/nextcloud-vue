# Proposal: time-capture-widget

## Why

pipelinq `time-entry-mobile-offline` (board PqMobiel, row `work-time-on-phone`) needs a timer on a phone that books hours on a client or a lead, also without a connection. The time-tracker leaf (`CnTimeTrackerTab`, `CnTimeTrackerCard`) only lists and links TimeManager clients, tasks and time entries; it has no Start, Pause or Stop. OpenRegister adds the write it needs, `POST /api/objects/{register}/{schema}/{id}/time-tracker/time` with `{start, durationMinutes, note?, project?}` honouring `Idempotency-Key` (openregister change `time-entry-capture-on-an-object`, openregister#11454). This change adds the capture widget on top of it, so pipelinq's page stays manifest configuration and other apps (dossiq inspections) can mount the same timer.

## What changes

- `CnTimeCapture`: Start, Pause (Resume) and Stop, a running clock, buttons of at least 48 x 48 px.
- Stop books the time run so far (whole minutes, at least 1, at most 1440) on the object through `useOfflineQueue(queue)`, so a capture made offline is kept in IndexedDB and sent once there is a connection, under one idempotency key.
- While captures wait, the widget says "1 entry waiting to be sent" or "{count} entries waiting to be sent".
- A running or paused timer is kept in localStorage under the queue's name and picked up after a reload.

## Out of scope

- The page that mounts it, the client or lead picker and the web app manifest (pipelinq).
- GPS: the consuming app adds coordinates to `note` where its user enables it.
