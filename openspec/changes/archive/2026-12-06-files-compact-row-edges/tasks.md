- [x] Compact row icon sized to its 18px glyph (CnFilesWidget.vue)
- [x] tests/components/CnFilesWidget.spec.js
- [x] Live pre-check (launchpad zuiddrecht-boards, LpDepartment Team files, the rule applied to launchpad's served nextcloud-vue.css): content inset 22 -> 19 (board 19), gapBelowTitle 20.3 -> 18.8 (board 17, unflagged), structure equal
- [x] Measure after the dev release is in launchpad's lock
  Measured 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, launchpad with nextcloud-vue 2.312.0-dev.33 in its lock (launchpad#3653), zuiddrecht-boards seed, LpDepartment (/apps/launchpad/demo-team-vergunningen, marieke) Team files at 1440: the first row's glyph sits 19px from the card edge (board 19), its box is 18x18 (no 24px cell), centred on the name line (glyph top 1485, name 1483.5 + 21).
