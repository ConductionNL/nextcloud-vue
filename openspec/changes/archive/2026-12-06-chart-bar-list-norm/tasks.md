- [x] `barNorm` prop: over-norm rows in the tone colour, norm mark on the track
- [x] `endpointSource.series[].scale`
- [x] CnDashboardPage pass-through
- [x] docs (component md)
- [x] jest tests/components/CnChartWidgetBarListNorm.spec.js
- [x] checked live on a launchpad team lead page (needs a launchpad build on the released version)
  Checked 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, OpenRegister main 34796e99, dossiq development 1b18590a (kvk packages + `openregister:example-set:install kvk`), launchpad development with nextcloud-vue 2.312.0-dev.33 (launchpad#3653), kvk-boards seed, kvk/LpTeamLead (/apps/launchpad/demo-teamleider as ruud.hofstede) at 1440, "Lead time per case type" (`barNorm` 5, mark off, series scale 0.125): seven rows from 1.2 to 6.5 working days (hours scaled to days); only "Buitenlandse rechtspersoon 6.5" is over the norm, `--over-norm --warning`, its fill rgb(191, 121, 0); the six under it keep the primary rgb(0, 103, 158).
