# Tasks: avatar-cell-user-display-name

- [x] 1.1 Test: an avatar cell with `user: true` shows the display name, keeps the id while loading, and a `nameField` name wins (`tests/components/CnCellRendererAvatarUserName.spec.js`, red on development).
- [x] 1.2 `CnCellRenderer.avatarName` reads `userDisplayName` for a user-id cell.
- [x] 1.3 Live: DqTaken Behandelaar reads "Pieter Jansen" on :8080 after the release.
  - Live 5 Dec 2026 (or-x3): NC 34 + PostgreSQL 16, dossiq development aa1dbfa9 locking 2.312.0-dev.19, user `admin` given the display name Pieter Jansen: the Behandelaar cells of the tasks assigned to `admin` read "Pieter Jansen" behind the initials PJ.
