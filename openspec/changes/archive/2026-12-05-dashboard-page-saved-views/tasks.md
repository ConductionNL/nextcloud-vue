# Tasks: dashboard-page-saved-views

- [x] 1. `savedViewHelpers`: `workspaceViewKeys`, `buildWorkspaceViewPayload` (every key, unset as ''), `extractViewWorkspace` (null for a view without a workspace); jest in `tests/utils/savedViewHelpers.spec.js`
- [x] 2. `CnSavedViewsWidget` `workspace` mode: list (scope + stores a workspace), counts through `workspace.count`, apply into the page workspace and the address, Save view, delete after confirmation; jest in `tests/components/CnSavedViewsWidget.workspace.spec.js`
- [x] 3. nl strings for the new texts
- [x] 4. Live: pipelinq My work saves, applies and deletes a view (with pipelinq `my-work-saved-views-and-phone` 7.1, after the release) — 5 Dec 2026, Nextcloud 34 + PostgreSQL 16.15, OpenRegister main aa547996, pipelinq development 21c57c0b (nextcloud-vue 2.312.0-dev.7), demo seed, in Dutch, as admin: on /my-work?priority=high, Weergave opslaan as "E2E hoge prioriteit" lists it with its count (3); on a fresh /my-work (no priority) applying it puts Hoog back on the Prioriteit control and marks the row `aria-pressed="true"`; deleting it after the confirmation leaves the empty text. 0 page errors.
