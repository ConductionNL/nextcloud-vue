# Query presets merge by id in a manifest delta

## Why
An install's delta (Pipelinq's `manifest_delta`, a Buildiq override) can retitle a page or a menu item, but an index
page's `queryPresets` is an unkeyed array, so a delta that names one preset replaces them all and drops their columns,
lenses and filters. The KvK story needs the Organisations preset titled "Ondernemingen" without copying the preset.

## What changes
- `KEYED_ARRAYS.queryPresets = 'id'`: a delta entry patches the preset with the same `id`, adds a new one, or removes
  one with `$op: remove`, as for `defaultSavedViews`.
- Docs: `docs/utilities/merge-manifest-delta.md`.

## Impact
A delta that sent a whole `queryPresets` array to replace it now merges by id: presets it leaves out stay. No fleet app
ships such a delta today (Buildiq does not edit presets).
