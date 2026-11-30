# Tasks: manifest-routes-follow-the-manifest

### Task 1: Late pages get routes
- **spec_ref**: `openspec/changes/manifest-routes-follow-the-manifest/specs/manifest-routes/spec.md#requirement-a-page-added-to-the-manifest-after-boot-gets-a-route`
- **files**: `src/utils/syncManifestRoutes.js`, `src/index.js`
- [x] Implement: `syncManifestRoutes`
- [x] Test: `tests/utils/syncManifestRoutes.spec.js`

### Task 2: A deep link waits for its late page
- **spec_ref**: `openspec/changes/manifest-routes-follow-the-manifest/specs/manifest-routes/spec.md#requirement-a-deep-link-to-a-late-page-waits-for-it`
- **files**: `src/utils/syncManifestRoutes.js`
- [x] Implement: `holdUnmatchedNavigation`
- [x] Test: `tests/utils/syncManifestRoutes.spec.js`
