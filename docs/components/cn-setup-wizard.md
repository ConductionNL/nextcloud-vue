---
sidebar_position: 24
---

# CnSetupWizard

Abstract, manifest-driven **first-time setup wizard** (ADR-042). Wraps
[`CnWizardDialog`](./cn-wizard-dialog.md) and renders a `manifest.setup.steps[]`
array by each step's `type`, reusing the same field components the admin pages
use. It is the second modal in the first-open flow (after the "help us" modal),
and is also openable from the admin page via
[`CnAdminSettingsShell`](./cn-admin-settings-shell.md), and by an admin from
the app's own settings modal in the user menu: [`CnAppRoot`](./cn-app-root.md#user-settings-modal)
draws a **Run the setup wizard again** button there for every app with setup
steps. Reopening changes nothing by itself: completed steps show as done.

It NEVER writes OpenRegister objects from the browser — OpenRegister enforces
RBAC on `saveObject`, so all persistence goes through a per-app server contract
(`POST /apps/{appId}/api/setup/config` and `/api/setup/action/{actionId}`), which
runs privileged. [`CnAppRoot`](./cn-app-root.md)'s `setup` phase gates the app
shell while a `required` step is unmet.

## Step types

| `type` | Renders | Persists via |
|--------|---------|--------------|
| `info` | a note card (`title` + `body`) | — |
| `config-fields` | fields from a JSON Schema (`fieldsFromSchema`), a repeatable group for an array of objects with `repeatable: true` | `POST /api/setup/config`, or `POST /api/setup/action/{action}` with an `action` |
| `choice` | an `NcSelect` bound to `configKey` (`options[]`, `multiple?`), cards with `display: "cards"`, or radio rows with `display: "rows"` | `POST /api/setup/config` |
| `example-sets` | the app's example sets from `GET /api/setup/status` (`exampleSets[]`): multi-select, a dry-run check, Load / Load again / Remove, the result with what was not written and generated passwords once | `POST /api/setup/action/{loadAction}` (default `load-example-set`), `removeAction` |
| `run-action` | auto-starts `POST /api/setup/action/{action}` on entry (spinner), result + a "Run again" button | the action itself |
| `summary` | a recap of step completion, with each step's `summaryHint` and, with `summaryEditable: true`, a Change button per row | — |
| `component` | the parent's `#step-<id>` slot (escape hatch) | up to the slot |

## Example sets

An `example-sets` step loads an app's example data from the wizard instead of
the command line. Reopening the wizard changes nothing by itself: the step
lists every set with whether it is loaded, and the admin picks what to load.

```json
{ "id": "examples", "type": "example-sets", "loadAction": "load-example-set", "removeAction": "remove-example-set" }
```

The step reads `exampleSets` from the app's `GET /api/setup/status`:

```json
{ "exampleSets": [
  { "id": "demo", "name": "Demo municipality", "description": "...", "counts": { "cases": 12 }, "createsUsers": true, "loaded": false }
] }
```

- **Check what would be loaded** posts `{ sets, dryRun: true }` to the `loadAction`; the server writes nothing and may answer `preview: string[]`. Without one the step lists the picked sets and their counts.
- **Load** posts `{ sets }`; the answer `{ success, message?, notWritten?: string[], users?: [{ username, password }] }` is shown. Generated passwords are shown once and never leave the step in an event.
- **Remove** shows on a loaded set when the step declares `removeAction`, and posts `{ sets: [id] }` to it.
- **Background runs.** When the load answers `runs: { <set>: <run> }` (the server queued the sets instead of loading them at once) and the step declares `runAction`, the step posts `{ set }` to `/api/setup/action/{runAction}` every two seconds until the run's `state` is no longer `queued` or `running`. It shows the `users` of the report that carries them, and a run whose `state` is `failed` turns the result into a failure naming the set. Without `runAction` the load's own answer is the result, as before.
- **How to load** shows when the step declares `runOptions: true`: one password for every account the set creates (optional), a daily refresh, and keeping only the current administrators as administrators. Load then posts `{ sets, password?, daily, hardening }`; the dry run never carries them. OpenRegister reads the same three from a tenant's system config, so the wizard and the config line give the same demo.

A successful load marks the step done and emits `action-result`. An app whose
status has no `exampleSets` shows "This app has no example sets", so the step
is safe to add before the server side exists. Apps that already load a dataset
from a `choice` step's cards (`loadAction` on a choice) keep working unchanged.

## A choice step's intro and footnote

A `choice` step's `body` is its intro. In the board look it is a plain
paragraph above the options, as the boards draw it; in the Nextcloud look it
stays an info note card. A `note` (or `footnote`) is a muted line under the
options, in either look. Both go through the app's own translations.

`noteStyle: "card"` draws the note as an info note card instead of the muted line (board DqInstellen, step 4).

On a `config-fields` step, `optionalLabels: true` puts "(optional)" after every field label the step's schema does not require, and `note` closes the step with a muted line ("Saved per field as you continue."). Any step with `skippable: true` gets a "Skip this step" button in the footer: it moves on without validating or saving the step (board PqInstellen, step 4).

```json
{
  "id": "case-types",
  "type": "choice",
  "display": "cards",
  "body": "Which case types do you start with?",
  "note": "You can add case types later under Case types."
}
```

On an admin page `CnAdminSettingsShell` passes its `appName` to the wizard, so
the title reads "Set up \{appName\}", and hands it the app's catalog as
`cnTranslate`.

In the board look the heading is the current step's title, under the eyebrow
"Set up \{appName\}, step N of M" ("Dossiq instellen, stap 4 van 5" in Dutch,
board DqInstellen). The app name goes through the host's translate.

## Radio rows

`display: "rows"` draws a choice as [CnChoiceCards](./cn-choice-cards.md) in its `rows` layout: one option per row, full width, the radio on the left and the description under the label (board DqInstellen, step 4). Use it for a short list of options that each need a sentence; `cards` suits options with stats and tags.

```json
{
  "id": "examples",
  "type": "choice",
  "display": "rows",
  "configKey": "example_data",
  "options": [
    { "value": "none", "label": "None, I will start empty" },
    { "value": "demo", "label": "Example data" }
  ]
}
```

## A preselected option

A choice step's `default` is the option chosen when the step opens (board DqInstellen, step 4, opens on "Example data"); with `multiple` it is an array of values. Next saves it like a picked option. A step the server already completed keeps its stored value: the default is not applied there.

```json
{ "id": "examples", "type": "choice", "display": "cards", "configKey": "example_data", "default": "demo", "options": [ ... ] }
```

## A step that depends on the app's state

`visibleWhen` offers a step only when the setup status says so: a dotted path
into the document `GET /api/setup/status` returns, whose value must be truthy,
or `{ "path": "...", "equals": <value> }` for an exact value. The step stays
hidden while the status loads, and when the path is not there.

```json
{ "id": "dwangsom", "type": "config-fields", "visibleWhen": "flags.hasPayouts" }
```

## Dataset cards that load themselves

A cards `choice` step can declare `loadAction`. Its datasets are then
checkboxes, so an app can offer several example datasets, and the card whose
value is `none` is the way to skip:

```json
{
  "id": "demo-data",
  "type": "choice",
  "display": "cards",
  "optionsSource": "datasets",
  "configKey": "demo_dataset",
  "loadAction": "load-demo-data",
  "title": "Load example data?"
}
```

- Checking a dataset unchecks "None"; checking "None" clears the datasets.
- While a checked dataset is not loaded, a primary **Load** button takes the
  place of Next in the footer. You cannot go on without the data you picked.
- Load loads every checked dataset that is not loaded yet, one after the
  other: each posts `{ "dataset": "<value>" }` to `/api/setup/action/{loadAction}`.
- Each card shows its own progress, then the server's `message` as success or error.
- A failed dataset keeps its error, and Load stays available for a retry.
- Once every checked dataset loaded, the footer shows Next again.
- Picking "None" and clicking Next stores the choice as before. Nothing loads.
- A step not declared `multiple` stores the checked values in its `configKey`
  as one comma-separated string (`"demo,crm"`), so a single pick is stored as before.

With `loadAction` you no longer need a separate `run-action` step after the
cards. A manifest that keeps the old two-step layout still works unchanged.

## Missing apps

Before it shows a step, the wizard checks the app's dependencies: the
`dependencies` prop, or the manifest's `dependencies` that `CnAppRoot`
provides.

- **A required app is missing or disabled.** The wizard shows the list of
  apps instead of the steps, with install and enable buttons for an admin.
  Next stays disabled and no step runs. Installing an app reloads the page.
- **An optional app is missing.** The steps show as usual. The first step
  lists the app as optional and not installed.

A step can also name the apps it needs:

```json
{ "id": "link-invoices", "type": "run-action", "action": "link-invoices", "requires": ["shillinq"] }
```

When any of those apps is absent, the wizard skips the step. The summary
shows it as skipped and names the missing apps.

Setup status counts a skipped step as not applicable: neither done nor
outstanding. It does not reopen the wizard in `CnAppRoot`, and a `required`
step does not gate the app either. Once the app is installed and enabled, the
step counts again. The wizard and [`useSetupStatus`](../utilities/composables/use-setup-status.md)
check the apps the same way: the `dependency_statuses` initial state first,
then the browser's own view of the enabled apps.

## Maintenance belongs on the admin page

Register repair and schema re-import are not setup. Put them on the admin
page with [`CnAdminActionCard`](./cn-admin-action-card.md), never in the
wizard.

## On-demand steps

Mark a `run-action` step `onDemand: true` when the user should run it only when
they ask, typically a destructive one such as removing example data:

```json
{ "id": "remove-example-set", "type": "run-action", "action": "remove-example-set", "onDemand": true }
```

An on-demand step:

- **never auto-runs**, whatever the server reports. It waits for the Run button.
- **is never outstanding work.** It does not open the non-gating wizard in
  `CnAppRoot`, and a resumed wizard never opens on it.
- **is ticked in the summary only when its action succeeded in this session.**
  Otherwise the summary shows it as "Not run". Apps often report such a step as
  `done` on purpose so it never auto-runs; without the flag the summary reads
  that flag as "this happened" and ticks a removal nobody ran.

Steps without the flag behave as before: a server-done `run-action` step is
ticked and never auto-runs.

## Declining an optional step

Give a `run-action` step `declineAction` when the user may choose not to do it,
for example connecting to a directory:

```json
{ "id": "connect-federation", "type": "run-action", "action": "connect-federation", "declineAction": "skip-federation", "declineLabel": "Do not connect" }
```

The step then shows a secondary button next to Run. It POSTs
`/api/setup/action/{declineAction}` and, when the answer is a success, marks
the step done. A step with a `declineAction` never auto-runs: the user picks Run
or the decline button. `declineLabel` goes through the app's translate and
defaults to "Skip". The app's own report must also count the decline as done,
or the wizard reopens on the next visit.

## A repeatable group

A `config-fields` step can ask for a list, such as the administrations an app
starts with. Mark an array-of-objects property `repeatable: true`: the step
draws one row of sub-fields (the items' properties, in their declared order)
with a Remove button per row and an Add row button (`addLabel` renames it).
Rows left empty are not sent. Give the step an `action` and the values go to
`POST /api/setup/action/{action}` as the request body instead of to the
config; an answer with `success: false` keeps the step open with its `message`.

```json
{ "id": "administrations", "type": "config-fields", "action": "create-administrations",
  "schema": { "type": "object", "properties": { "administrations": {
    "type": "array", "title": "Administraties", "repeatable": true, "addLabel": "Administratie toevoegen",
    "items": { "type": "object", "properties": {
      "name": { "type": "string", "title": "Naam" },
      "loonheffingennummer": { "type": "string", "title": "Loonheffingennummer" } } } } } } }
```

The step posts `{ "administrations": [{ "name": "...", "loonheffingennummer": "..." }, ...] }`.

## The recap

Every step can carry a `summaryHint`, a muted line under its row in the
`summary` recap (through the app's translations). A `summary` step with
`summaryEditable: true` gives each row a Change button that opens that step
again, without validating the step the reader is on. In the board look the
same button sits on a readiness row that names a `step` and has no `link`.

A `summary` step with `healthCheck: true` draws one line under the recap from
the `health` block of the app's setup status:

```json
{ "health": { "ok": true, "checks": [
  { "id": "register", "label": "register imported with 54 schemas", "ok": true },
  { "id": "jobs", "label": "background jobs running", "ok": true }
] } }
```

When every check passes the line reads "Check passed:" and names them all.
Otherwise it reads "Check found a problem:" and names only the failing checks.
Labels go through the app's translations. Without a `health` block no line is
drawn.

## Try it

```vue
<template>
  <CnSetupWizard
    :app-id="'procest'"
    :steps="manifest.setup.steps"
    @action-result="onActionResult"
    @complete="onComplete"
    @close="show = false" />
</template>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `appId` | `string` | — (required) | App id; builds the `/apps/{appId}/api/setup/*` URLs. |
| `steps` | `Array` | `[]` | The `manifest.setup.steps` array to render. |
| `dialogTitle` | `string` | `"Set up this app"` | Dialog header. Overridden by `appName` when that prop is set. |
| `appName` | `string` | `''` | The app's display name. When set, the title becomes `Set up {appName}` instead of the generic `dialogTitle` default — pass the same display name `CnAppRoot` already resolves (`appDisplayName \|\| manifest.name \|\| appId`). |
| `submitLabel` | `string` | `"Finish"` | Final-step submit label. |
| `cancelLabel` | `string` | `"Cancel"` | Cancel label. |
| `nextLabel` | `string` | `"Next"` | Next label. |
| `backLabel` | `string` | `"Back"` | Back label. |
| `runLabel` | `string` | `"Run"` | Run-action button label, shown only as a manual fallback — the action itself starts automatically the moment the step becomes current. |
| `rerunLabel` | `string` | `"Run again"` | Run-action button label offered after a run has already finished. |
| `runningLabel` | `string` | `"Loading…"` | Label shown beside the spinner while a run-action step's action is in flight. |
| `successText` | `string` | `"Setup complete."` | Result-phase success text. |
| `cancellable` | `boolean` | `true` | Whether the wizard can be dismissed before finishing. Pass `false` when a REQUIRED step is unmet and the host is gating its shell behind this wizard — an offered-but-non-functional Cancel would be misleading. |
| `dependencies` | `Array` | `[]` | The app's dependencies in the manifest's shape (app-id strings or `{ id, name?, required? }`). Falls back to the injected manifest's `dependencies`. See [Missing apps](#missing-apps). |
| `loadLabel` | `string` | `"Load"` | Label of the footer's primary Load on a dataset step; it loads every checked dataset. |
| `reloadLabel` | `string` | `"Load again"` | Deprecated and unused: the per-card Load button it labelled is gone. Kept so callers that pass it do not break. |
| `completedStepIds` | `Array<string>` | `[]` | Ids of steps the server already reports done (e.g. from `useSetupStatus(...).steps`). Lets a freshly (re)mounted wizard resume at the first actually-unmet step and show correct done-markers, instead of restarting from the top — this component's own local state only tracks the current session. |
| `startStep` | `string` | `''` | The id of a step to open on, for a link that names one. Wins over resuming; ignored when no step has that id. `CnAppRoot` passes it from the address: `?setup=open` opens the wizard, `?setup=<stepId>` opens it at that step (setup-wizard-opens-at-a-step). |

## Resuming vs. starting fresh

`completedStepIds` only affects **resuming**:

- **Fresh setup** (`completedStepIds` empty) — always opens at step one, so a leading `info` / welcome step is actually seen.
- **Returning session** — opens at the first unmet **actionable** step, skipping `info` and `summary` steps (they have nothing to resume past) and on-demand steps (they are never outstanding).
- **Everything done** — opens at step one.

A server-done `choice` step also stops blocking `Next` when the user back-navigates onto it. `choiceModel` is session-local, so a resumed-past step renders blank even though its value is already persisted; the wizard treats a server-done step as satisfied instead of demanding a re-pick, and skips the redundant POST.

## Events

| Event | Payload | When |
|-------|---------|------|
| `complete` | — | The last step was submitted (setup finished). Note the wizard switches into its result phase here — the host should keep it mounted until `close`. |
| `action-result` | `{ stepId, action, success, message, dataset? }` | A `run-action` step finished, or a dataset card's Load finished (then `dataset` is the card's value). |
| `step-change` | `{ stepId, stepIndex, direction }` | The active step changed. |
| `close` | — | The dialog should close. |

## Slots

- `#step-{id}` — override a step's body (for `component` steps or any bespoke step). Scope: the `CnWizardDialog` step scope plus `{ step, runAction, saveConfig }`.
- `#actions-start` — extra footer actions before the wizard's own buttons, passed through to `CnWizardDialog`'s `#actions-start`. Scope: `{ currentStep, stepIndex, totalSteps, isFirst, isLast, loading, close }`.

## See also

- [`CnWizardDialog`](./cn-wizard-dialog.md) — the multi-step engine this wraps.
- [`CnAppRoot`](./cn-app-root.md) — gates the shell on required-unmet setup (`setup` phase).
- [`CnAdminSettingsShell`](./cn-admin-settings-shell.md) — opens this wizard from the admin page.
- [`useSetupStatus`](../utilities/composables/use-setup-status.md) — the status composable that drives gating.
