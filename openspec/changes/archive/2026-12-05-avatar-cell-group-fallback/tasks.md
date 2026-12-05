# Tasks: avatar-cell-group-fallback

- [x] 1.1 Test: an empty avatar cell names the row's first group with its initials; a held row keeps the person; neither shows a dash (`tests/components/CnCellRendererAvatarGroup.spec.js`, red before).
- [x] 1.2 CnCellRenderer `groupField` / `groupLabel`.
- [x] 1.3 Live: DqTaken pooled tasks read "Team Woo, niet geclaimd" on :8080 (dossiq Tasks Behandelaar column).
  - 5 Dec 2026 (larpinq overflow, NC 34 + PostgreSQL 16, OpenRegister main c78d230f, dossiq development 46cf0e5a locking 2.312.0-dev.23, Zuiddrecht example set): as thomas.kuiper (in group behandelaars), Tasks lens Unclaimed: the pooled task "Zienswijze derde belanghebbende vragen" (candidateGroups [behandelaars], no assignee) reads "B Behandelaars, unclaimed"; with language nl, "Behandelaars, niet geclaimd". Assigned rows keep the person ("PJ Pieter Jansen"), no dash.
