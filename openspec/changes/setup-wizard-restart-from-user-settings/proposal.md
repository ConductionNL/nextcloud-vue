# Proposal: setup-wizard-restart-from-user-settings

## Summary

An admin can run an app's setup wizard again from the app's own settings
modal in the user menu. `CnAppRoot` draws a **Setup wizard** section with a
**Run the setup wizard again** button for every app whose manifest declares
setup steps. The button closes the modal and opens `CnSetupWizard` at its
start, exactly as `?setup=open` does.

## Motivation

Example and demo data load mostly from occ today (`openregister:example-set:install`,
`portaliq:example-site:install`, `launchpad:demo:load`). The setup wizard
already offers example sets (decidiq, ADR-042), but after the first run it only
reopens from the admin page or from a hand-typed `?setup=open`. One button in
the settings modal gives every app with a setup wizard a way to load demo data
from the browser.

## What changes

- New user-settings section key `setup`, drawn only for an admin of an app
  with enabled `setup.steps`. It is in the default order, also for apps that
  fill the older `#user-settings` slot. An explicit `userSettingsSections`
  list without `setup` hides it.
- Reopening writes nothing: completed steps show as done through
  `completedStepIds`, as they already do.
- Dutch copy: "Installatiewizard" / "Installatiewizard opnieuw starten".

## Not in this change

A generic example-set step type (list sets from `/api/setup/status` with
counts, multi-select, dry run, progress, generated passwords shown once).
The cards `choice` step with `loadAction` already loads one dataset per card;
the richer step is a follow-up.

## Affected projects

- [x] `nextcloud-vue`: `CnAppRoot`, docs, l10n (en, nl), tests.
