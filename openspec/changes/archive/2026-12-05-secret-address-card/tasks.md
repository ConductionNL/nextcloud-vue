# Tasks: secret-address-card

- [x] CnSecretAddressCard: status, create shown once, safe extra links, copy, reset, revoke with a confirm, dialog mode
- [x] Docs page docs/components/cn-secret-address-card.md
- [x] Unit tests tests/components/CnSecretAddressCard.spec.js
- [x] learniq: calendar feed in the user settings dialog, hall screen address as an open-modal action (after the release)
  - 5 Dec 2026 (keepiq lane, overflow): learniq#3149. The calendar feed is a `#user-settings-sections` section and the timetable page's dialog, the display screen's Address action is `open-modal` on a thin CnSecretAddressCard dialog. Checked live on Nextcloud 34 + PostgreSQL 16: create 201 shown once, settings revoke then the old feed 404, screen address opens signed out (200).
