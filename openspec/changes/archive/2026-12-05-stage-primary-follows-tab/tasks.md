## 1. Build

- [x] 1.1 `stagePrimaryOnTab` gates the header primary (tests/components/CnDetailPageActionsByTab.spec.js, new case red on development)
- [x] 1.2 dossiq: the in-progress/intake/review stage actions stand aside for ai-oversight
  - Checked 5 Dec (or-07, overflow): dossiq development 44139cde `src/menu-layout.simple.json` CaseDetail `primaryActionByStage` intake, in-progress and review (`stage-next-step`) each carry `notTabs: ["ai-oversight"]`.
- [x] 1.3 Schema 2.155.0: tabs/notTabs on a header action (inline stage entry), hash recorded; RENUMBER at merge if 2.155.0 is taken
