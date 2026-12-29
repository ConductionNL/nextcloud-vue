# Tasks
- [x] Check first whether `entitySource: "endpoint"` with `sourceConfig.url: "/apps/openregister/api/schemas/{id}"` already loads a schema end to end; if it does, build the named sources as thin wrappers over the same read so a manifest does not restate the URL.
- [x] Add `schemasSource`, `registersSource` and `sourcesSource` to `src/composables/indexSources.js` (list read plus one-record read), with default columns so `type: "index"` pages can name them too.
- [x] Confirm `CnDetailPage.vue` (`recordSource`, `hasRecordSourceFetch`, `currentObject`) passes the entity to the `tabs` widget, `bodyWidgets` (`CnBodySections`) and the `facts` / `info` widgets, and fix any path that only reads the object store.
- [x] Decide how `requires: "update"` behaves on a foundation entity (no object rights read): draw the action and let the server decide, and document it.
- [x] Manifest schema, validator and type updates.
- [x] Unit tests and docs.
- [x] Spec delta in `openspec/changes/foundation-entity-record-sources/`.
