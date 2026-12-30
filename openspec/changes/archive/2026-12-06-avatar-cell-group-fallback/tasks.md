# Tasks: avatar-cell-group-fallback

- [x] 1.1 Test: an empty avatar cell names the row's first group with its initials; a held row keeps the person; neither shows a dash (`tests/components/CnCellRendererAvatarGroup.spec.js`, red before).
- [x] 1.2 CnCellRenderer `groupField` / `groupLabel`.
- [x] 1.3 Live: DqTaken pooled tasks read "Team Woo, niet geclaimd" on :8080 (dossiq Tasks Behandelaar column).
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23, demo seed; pipelinq lane overflow): a task offered to group team-woo (display name Team Woo) with no assignee reads "TW Team Woo, niet geclaimd" in DqTaken's Behandelaar column (nl); held tasks keep the person ("A admin"); no dash.
