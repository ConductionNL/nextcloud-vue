- [x] barListFilter + barListTotal props, total over every group
- [x] component CSS
- [x] CnDashboardPage pass-through
- [x] docs
- [x] jest tests/components/CnChartWidgetBarListFilter.spec.js
- [ ] checked live on LpDemoDrilldown (needs a launchpad build on the released version)
  Not measured (or-x3, 6 Dec 2026): the showcase installs, its four cards carry cn-chart-widget__bar-list--filter, but the cwf-perf data seeder (launchpad tests/e2e/support/cwfPerfSeed.cli.mts) dies in Node 22.23 with an internal assert(!this.paused), so the lists stay empty.
