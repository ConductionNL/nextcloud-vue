# Tasks: audit-card-exclusions-in-the-query

- [x] 1.1 Test (red first): `tests/components/CnAuditTrailCardServerExclusions.spec.js` (2 of 4 red: no notIn params).
- [x] 1.2 `CnAuditTrailCard.addExclusions` on the own trail URL and each related trail URL; the browser filter stays.
- [ ] 1.3 Live: DqSociaalDomein side Historie on :8080 after openregister audit-trail-not-in-filter and this land.
  - Still open (or-x3, 6 Dec): openregister audit-trail-not-in-filter is archived (2026-12-05), but dossiq's CaseDetail declares no side Historie card (the board DqSocialDomain draws one; dossiq has only the case-timeline panel), so there is no card to read. The one dossiq audit-trail card with `excludeActions` is on LhsRecommendationDetail.
- [x] 1.4 `auditExclusionParams` (utils/auditEntries.js) used by the card, `CnTimelineWidget` and `CnTabsWidget` countAuditTrail (`tests/components/AuditExclusionsInTheQueryTimelineTabs.spec.js`, red first 3/3).
