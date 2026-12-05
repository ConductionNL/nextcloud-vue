# settings-board-look

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [admin-settings-lazy-tabs](../../changes/archive/2026-12-05-admin-settings-lazy-tabs/), [admin-settings-tabs](../../changes/archive/2026-12-05-admin-settings-tabs/)

## Purpose

An admin page with expensive tabs loads one tab at a time without wrapping each tab in its own condition.

## Requirements

### Requirement: The admin shell can mount only the open tab

With `lazyTabs`, CnAdminSettingsShell SHALL mount a tab's `tab-<id>` slot only while that tab is open, and SHALL
unmount it when another tab opens. Without `lazyTabs` it SHALL keep every panel mounted, as before.

#### Scenario: Only the open tab is mounted

- **GIVEN** an admin shell with three tabs and `lazyTabs`
- **THEN** only the first tab's panel content is mounted
- **WHEN** the reader opens the second tab
- **THEN** its panel content mounts and the first tab's unmounts

#### Scenario: A revisited tab mounts afresh

- **GIVEN** a reader who opened the second tab and went back to the first
- **THEN** the first tab's panel content has mounted twice

#### Scenario: The address names a tab

- **GIVEN** an address with `?tab=<third>` and `lazyTabs`
- **THEN** only the third tab's panel content is mounted

#### Scenario: Without lazyTabs

- **GIVEN** an admin shell with three tabs and no `lazyTabs`
- **THEN** every tab's panel content is mounted, as before

### Requirement: The admin shell can draw a tab strip

`CnAdminSettingsShell` SHALL accept `tabs` as `[{ id, label, count? }]` and, when it holds at least one tab, SHALL draw a tab strip directly under the header with one tab per entry and its count after the label. The panel of a tab SHALL be the app's `tab-<id>` slot. The version card, the credential broker and the default slot SHALL show only while the first tab is open. The open tab SHALL be the one the address names in the `tabQueryKey` query parameter (default `tab`), else the first. Opening a tab SHALL write its id to that parameter without adding a history entry and SHALL emit `tab-change` with the id. The strip SHALL follow the WAI-ARIA tabs pattern, with the arrow keys, Home and End moving between tabs. Under the board look a panel's settings sections SHALL be cards on the shell's grid. Without `tabs` the shell SHALL render as before.

#### Scenario: Shillinq settings with three tabs

- **GIVEN** a shell with tabs Algemeen, Verplichte velden (12) and Koppelingen (5)
- **THEN** the strip under the header reads "Algemeen", "Verplichte velden 12" and "Koppelingen 5", with Algemeen open and the version card shown
- **WHEN** the reader presses ArrowRight on the open tab
- **THEN** Verplichte velden is open and focused, the address reads `?tab=velden`, and the version card is gone

#### Scenario: A link to a tab

- **GIVEN** the address `/settings/admin/shillinq?tab=velden`
- **WHEN** the page loads
- **THEN** Verplichte velden is the open tab
