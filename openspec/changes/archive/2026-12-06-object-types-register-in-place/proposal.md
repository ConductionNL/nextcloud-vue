# Proposal: object-types-register-in-place

## Why

`useObjectStore.registerObjectType` replaced eleven state maps (`objectTypeRegistry`, `collections`, `objects`,
`loading`, `errors`, `pagination`, `searchTerms`, `schemas`, `registers`, `facets`, `lenses`) with a spread copy per
registered type, a Vue 2 workaround for untracked new keys. An app registering its types at boot paid that once per
type, quadratic in the number of types and every copy read through the reactive proxy: pipelinq registers ~70 types
before it mounts and spent ~15 ms of main thread in `registerObjectType` alone (CPU profile, reference stack), on every
page load.

## What changes

The library is Vue 3, which tracks a key added to a reactive object, so `registerObjectType` writes the type's key into
each map in place. The state after registering is the same, re-registering still starts the type's state again, and a
computed or watcher reading the maps (or a key in them) still updates.
