# A settings page section resolves its component from the app registry

CnSettingsPage looked a section's `component` (and a `component` widget's
`componentName`) up only in the legacy custom-component map
(`customComponents` prop, else the injected `cnCustomComponents`). Apps that
pass only the v2 `registry` to CnAppRoot, such as pipelinq, register sections as
`{ kind: 'section', component }` and got an empty card with a console warning.

The resolver now falls back to the injected `cnRegistry`: a name that is not in
the custom-component map resolves to the registry entry's `component`. The map
still wins on the same name, so no existing page changes.

Story: ConductionNL/nextcloud-vue#3831. Found in ConductionNL/pipelinq#6508.
