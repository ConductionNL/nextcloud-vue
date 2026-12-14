- [x] CnHeaderWidget: muted colour only for lines without a variant
- [x] jest spec CnHeaderWidgetFigureNoteVariant
- [x] launchpad lock bump; re-measure kvk/LpTeamLead
  Measured 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, OpenRegister main 34796e99, dossiq development 1b18590a (kvk packages + `openregister:example-set:install kvk`), launchpad development with nextcloud-vue 2.312.0-dev.33 (launchpad#3653), kvk-boards seed, kvk/LpTeamLead (/apps/launchpad/demo-teamleider as ruud.hofstede) at 1440: "standard 5, last month 3.9" carries `cn-kpi-card__label--success` and reads rgb(6, 110, 3), "2 already overdue" `--error` rgb(191, 0, 0); the lines without a variant ("+3 since Friday", "clock stopped", every caption) stay muted rgb(107, 107, 107).
