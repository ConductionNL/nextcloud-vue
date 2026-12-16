# CnFeatureToggles

The Features section of an app's admin page: one switch per feature toggle the app declares, saved together with one button.

It reads `featureDeclarations` (`key`, `label`, `description`, `default`) and `features` (the merged map, each toggle's default under the instance override) from the app's settings endpoint, `GET /apps/<appId>/api/settings`, and saves with `PUT` on the same URL as `{ features: { key: boolean } }`. The server refuses an undeclared key with 422 and writes nothing; the refusal shows above the switches and the draft stays. After a save, the page's own feature flags follow (`setFeatureFlags`), so `visibleIf: { feature }` and `visibleWhen.feature` read the new values at once.

An app that declares no toggles, or has no settings endpoint, renders nothing.

`CnAdminSettingsShell` renders it below the app's own sections (`showFeatures`, default on). Use it directly on an admin page that does not use the shell.

## Usage

```vue
<CnFeatureToggles app-id="myapp" @saved="onSaved" />
```

The toggles themselves are declared in the app's manifest `features` (schema v2) and in the `features` block of its register configuration; OpenRegister's manifest endpoint hands the merged map to the client as `runtime.features`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `appId` | String | (required) | The app whose toggles are shown; its settings endpoint is `/apps/<appId>/api/settings`. |
| `settingsUrl` | String | `''` | Another settings URL, already generated. |
| `title` | String | `''` | Section title; defaults to "Features" (Dutch "Functies"). |
| `description` | String | `''` | Section description; defaults to "Turn parts of the app on or off for this installation". |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `saved` | `{ [key]: boolean }` | The toggles after a save. |

## Slots

None.
