## 1. Build

- [x] 1.1 Summary tile, facts reset, note.icon (tests/components/CnActionDialogBoardLook.spec.js, 3 red on development)
- [x] 1.2 Board note size against a theme's paragraph size (same test)
- [x] 1.3 dossiq case-archive note.icon LockOutline
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: the case-archive CnActionDialog config `note` carries `icon: "LockOutline"` (`src/manifest.json` line 7272).
- [x] 1.4 Templates read through the built-in and app formatters (`{@self._retention.retentionPeriod|isoDuration}` reads 5 years)
