# Proposal: open-action-form

## Why

dossiq and pipelinq both open their own create dialog on Nextcloud Mail's page,
for OpenRegister's Mail panel ("New case / ticket / lead from this mail", CASE
EMAIL FIRST, 2 Dec 2026). Each app mounted `CnActionButtons` itself with a hidden
button bar, watched its `formEntry` and listened for `created`: the same ~80
lines twice (dossiq `MailNewCaseHost.vue` + `openNewCaseDialog.js`, pipelinq
`MailCreateHost.vue` + `openMailCreateDialog.js`). Ruben asked for the Mail entry
to be shared through nextcloud-vue where it fits.

## What changes

- `openActionForm(action, { setup })`: mounts the open-form dialog of an action
  outside any page and resolves with the created object, or null when the dialog
  closes without one or cannot open. `setup(app)` installs pinia and provides what
  `CnAppRoot` would.

## Not in this change

- A helper for the `window.OCA.OpenRegister.mailCreateDialogs` registration: the
  apps register from a tiny entry on Mail's page that must not import the library
  barrel (its shared chunk is not loaded there), so it stays a few lines in each app.
- Moving dossiq and pipelinq onto it: each app takes it with its next library bump.
