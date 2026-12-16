# Tasks: screens-tab-counts-parity

## Implementation Tasks

### Task 1: A tab can count its list
- **spec_ref**: `openspec/changes/screens-tab-counts-parity/specs/tab-counts/spec.md#requirement-a-tab-can-count-its-list`
- **files**: `src/components/CnTabsWidget/CnTabsWidget.vue`, `docs/components/cn-tabs-widget.md`
- [x] Implement: `countSourceOf`, `refreshWidgetCounts` (mount, record change, refresh), count precedence
- [x] Test: child list with filter and context, named list, count and countField win, failure and no list, nothing without countFrom, another record (`tests/components/CnTabsWidgetCountFrom.spec.js`)

### Task 2: Live check
- [x] DqContact and PtAccount on :8080 (not run: needs a release and the apps to declare `countFrom`)
  - DqContact half done: Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, OpenRegister main ba3ac234, dossiq development c8425a1c (+ dossiq#8465 for the dialog keys), nextcloud-vue 2.312.0-dev.23, user language nl, 1440x900: a person linked as requester on two cases reads "Zaken 2" and "Contactmomenten 0" (countFrom requests `case?requester=...&_limit=1`, `contactmoment?contact=...&_limit=1`). PtAccount half open: blocked: portaliq development (6df4c07) locks nextcloud-vue 2.274.0, which predates this change; it runs once portaliq takes 2.312.0-dev.23 or later. Its PortalAccountDetail page also declares no `countFrom` yet.
  - PtAccount half: not applicable any more. The board PtAccount (design-system main, screens-src/zuiddrecht/PtAccount.dc.html) draws no tab strip on this record, and portaliq's PortalAccountDetail follows it (sessions and messages are cards, their numbers in the "Uitgegeven sessies" / "Actieve sessies" stats blocks). Checked live 6 Dec 2026 (or-x2) on Nextcloud 34.0.6 + PostgreSQL 16.15, OpenRegister main, portaliq development built against @conduction/nextcloud-vue 2.312.0-dev.25 (portaliq itself still locks 2.274.0), Zuiddrecht example site, user language nl, 1440x900, account "Voorbeeld Klant (placeholder)": no role="tab" on the page. Boards are canon, so there is no tab count to declare there; DqContact (above) covers the requirement.
