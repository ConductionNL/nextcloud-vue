# Proposal: settings-reads-seeded-from-the-page

## Why

PERF-HANDOFF (29 Nov 2026, re-measure after settings-reads-shared-across-sections): dossiq's admin page is still over the
settings floor (#system +550..+647 ms, #advanced +692..+810 ms). Each API answers in ~45 ms on its own, but the page
starts ~11 reads at once right after its scripts run, and under that burst each takes 200-570 ms. Every read is a full
Nextcloud bootstrap; the admin form's PHP has already bootstrapped once and can put the same answers in the page. The
lever named there: carry the boot reads as initial state.

## What changes

- `seedSettingsReads(answers)` in `utils/sharedSettingsRead.js`, exported from the package: the page hands over the
  bodies of settings reads it already has, by app path.
- `sharedSettingsRead` serves the first non-fresh read of a seeded URL from its seed (and every read joining it while
  in flight); the seed is then gone. A `fresh` read drops an unused seed and asks the server.
- Because CnSettingsFieldsSection already reads through `sharedSettingsRead`, a seeded section sends no GET at load.

## Not in this change

- No settled cache: after the seed is used, reads go to the server as before.
- Which reads an app seeds, and producing their bodies server-side, is the app's change (dossiq admin-settings-tabs 2.3).
