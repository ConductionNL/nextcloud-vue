- [x] `fetchUserStatusesOf` in peopleStatus.js (per user, 60 s cache, max 100)
- [x] CnPeopleWidget reads one by one when the list answers nothing, also when the people arrive after the list
- [x] jest tests/components/CnPeopleWidgetPresenceOneByOne.spec.js
- [x] checked live on a launchpad team lead page with `shareapi_restrict_user_enumeration_to_group=yes`
  Checked 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, launchpad with nextcloud-vue 2.312.0-dev.33 (launchpad#3653), kvk-boards seed, `shareapi_restrict_user_enumeration_to_group=yes`, kvk/LpTeamLead (/apps/launchpad/demo-teamleider, ruud.hofstede, group kvk-medewerkers of six; three with a status message, one away): the status list answers `[]`, the widget then reads `statuses/{userId}` once per person (six reads) and "Team today" reads "4 of 6 present", the three messages on their rows, the two without a status "Offline".
- [x] `fetchStatusesOf` / `fetchStatuses(axios, userIds)` in utils/nextcloudDirectory.js (max 100, nobody one by one when the list read fails)
- [x] CnTeamWorkloadWidget and the `users` index source read one by one when the list answers nothing
- [x] jest tests/utils/nextcloudDirectoryStatuses.spec.js, CnTeamWorkloadWidget.spec.js, indexSourcesUsers.spec.js (new cases fail on the old code)
