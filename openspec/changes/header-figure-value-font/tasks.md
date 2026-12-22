- [x] kpi-card.css: stacked value line-height hook
- [x] CnHeaderWidget: value font family and line-height variables
- [x] docs/components/cn-header-widget.md
- [x] jest spec CnHeaderWidgetFigureValueFont
- [ ] launchpad: kvk teamleider title sets both; re-measure kvk/LpTeamLead
  Half measured 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, OpenRegister main 34796e99, dossiq development 1b18590a (kvk packages + `openregister:example-set:install kvk`), launchpad development with nextcloud-vue 2.312.0-dev.33 (launchpad#3653), kvk-boards seed, kvk/LpTeamLead (/apps/launchpad/demo-teamleider as ruud.hofstede) at 1440: the placement sets both variables (kvk-boards.json); the number reads 28px at line-height 33.6px (1.2), as the board. The family is not measured: it resolves `var(--kvk-basis-heading-font-family, inherit)`, which only the kvk token set defines, and thematiq refuses to activate kvk until an administrator confirms the house-style licence (BLOCKED-EXTERNAL, Ruben). Without it the number inherits the body font. Open for that half.
