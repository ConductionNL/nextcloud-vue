# Proposal: checklist-run-keeps-answers-offline

## Why

An inspector on site loses the connection in a basement or a field. On dossiq's Field inspection page (board
DqInspection, the middle phone frame) the checklist run saves through the object API: without a connection the save
fails with "The answer could not be saved. Try again." and the inspector cannot move on. dossiq's capability row 16.2
(REQ-CRS-45) asks the opposite: the answers and photos are kept on the device and sent when the connection returns.

## What changes

- CnChecklistRunWidget takes `content.keepOffline`. A save that fails for want of a connection (the browser is offline,
  or the request got no answer) keeps the unsaved answers on the device and lets the inspector move on. The run says
  so (`keptOfflineText`, default "Kept on this device. Sent when the connection returns.").
- The answers' values, notes and places go to the browser's local storage, keyed by the run; held photos stay in the
  page for as long as it is open.
- When the connection returns (the browser's `online` event) every kept answer is saved, the stored copy is forgotten,
  and a finish asked for meanwhile follows.
- A reload restores the kept answers over the record's and, online, saves them.
- Without the option nothing changes: an offline save is an error and the page stays.

No schema change: widget content is open.
