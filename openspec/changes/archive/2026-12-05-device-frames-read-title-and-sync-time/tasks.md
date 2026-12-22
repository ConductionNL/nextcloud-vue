## 1. Widget

- [x] 1.1 `titleFrom` on a frame (test: tests/components/CnDeviceFramesWidgetSources.spec.js, red before)
- [x] 1.2 `status.syncedFrom` + `offlineSyncedText` (same test)
- [x] 1.3 Document both in docs/components/cn-device-frames-widget.md
- [x] 1.4 dossiq titles the DqInspectie checklist frame by the inspection underway and names the last synchronisation
  - Checked 5 Dec (or-07, overflow): dossiq development 44139cde `src/manifest.d/72-field-inspection.json` `inspection-frames`: the checklist frame's `titleFrom` reads `location` of the reader's in-progress `fieldInspection` (newest `startedAt`), and `status.syncedFrom` reads `lastAttemptAt` of a synced `syncQueue` entry with `offlineSyncedText` "Offline · synchronised at {time}".
