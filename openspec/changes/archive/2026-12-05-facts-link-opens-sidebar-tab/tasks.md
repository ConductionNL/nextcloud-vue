# Tasks: facts-link-opens-sidebar-tab

- [x] 1.1 Test: a facts link with `sidebarTab` opens the object sidebar on that tab and is absent without a sidebar (`tests/components/CnFactsWidgetSidebarTabLink.spec.js`, red on development).
- [x] 1.2 CnFactsWidget `link.sidebarTab`.
- [x] 1.3 Live: DqContact / DqOrganisatie "Historie bekijken" opens the audit tab on :8080 (dossiq r25/party-history-link).
  - Live 5 Dec 2026 (or-x3, NC 34 + PostgreSQL 16, dossiq development aa1dbfa9 locking 2.312.0-dev.19, board look, language nl): on an organisation page "Historie bekijken" opens the object sidebar on its history list (audit entries with date, user and action).
