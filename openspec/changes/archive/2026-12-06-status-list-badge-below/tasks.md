# Tasks

- [x] `badgePosition` prop (`end` default, `below`) with the two-line row
- [x] `dueFormat` prop (`label` default, `relative`) with today/tomorrow marked soon
- [x] Jest: default row unchanged, two-line row order, relative due texts and classes, overdue kept
- [x] launchpad: work packages widget passes `content.badgePosition` / `content.dueFormat` (follow-up after the -dev release)
  Checked 6 Dec 2026 (pipelinq lane, overflow) on launchpad development eb9224d: WorkPackagesWidget passes `content.badgePosition` and `content.dueFormat` to CnStatusList (`below`/`relative`, anything else falls back to `end`/`label`), its spec REQ-WP-007 green (WorkPackagesWidget.spec.js 14 tests); the zuiddrecht Today placement sets both. The rows themselves need an OpenProject account to render live (launchpad seed-work-packages-project).
