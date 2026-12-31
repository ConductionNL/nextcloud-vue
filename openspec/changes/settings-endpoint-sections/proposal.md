## Why
Four pages (humaniq, pipelinq, shillinq, thematiq) keep a hand-written settings view because their values live behind an app endpoint (ConductionNL/nextcloud-vue#3783).

## What changes
`CnSettingsFieldsSection` takes `endpoint: { load, save }`, an action with `reveal: "once"` shows the secret it returns once with a copy button, and a field with `onChange: "switch"` POSTs the choice and emits a scope event.
