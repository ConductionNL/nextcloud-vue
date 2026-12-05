# Tasks: held-navigation-retries-once

### Task 1: A held navigation is sent to its late page once
- **spec_ref**: `openspec/changes/held-navigation-retries-once/specs/manifest-routes/spec.md#requirement-a-held-navigation-is-sent-to-its-late-page-once`
- **files**: `src/utils/syncManifestRoutes.js`
- [x] Implement: the hold guard remembers the address it sent and lets a returning held navigation stand
- [x] Test: `tests/utils/syncManifestRoutes.spec.js` (guard before and after the hold; a later hard load still opens the page)
