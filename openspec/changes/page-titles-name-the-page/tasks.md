# Tasks: page-titles-name-the-page

- [x] 1. `src/utils/documentTitle.js` composes the title from the record, the page and the base title, and keeps an
      environment prefix in front (REQ-PGT-001, REQ-PGT-003). Verify: Jest over the composition and the prefix.
- [x] 2. `CnPageRenderer` writes the page title on every route and restores the title it found when it unmounts, and
      provides `cnDocumentTitle` (REQ-PGT-001). Verify: Jest mounting the renderer on two routes.
- [x] 3. `CnDetailPage` reports its record's display name through `cnDocumentTitle` and clears it when it unmounts
      (REQ-PGT-002). Verify: Jest with and without the provider.
