# settings-board-look Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [admin-settings-tab-in-fragment](../../)

## Purpose

An admin page keeps its open tab in the address fragment without writing fragment handling of its own.

## ADDED Requirements

### Requirement: The admin shell can keep the open tab in the fragment

With `tabInFragment`, CnAdminSettingsShell SHALL read the open tab from the address fragment (`#<id>`) on mount,
SHALL write `#<id>` as a new history entry when the reader picks a tab (so Back returns to the tab open before it), and SHALL open the tab the fragment
names when the fragment changes. It SHALL NOT read or write `tabQueryKey` while `tabInFragment` is on. Without
`tabInFragment` the query parameter behaviour is unchanged.

#### Scenario: The fragment names a tab

- **GIVEN** an address ending in `#delen` and a shell with `tabInFragment` and a tab `delen`
- **THEN** the `delen` tab is open

#### Scenario: Picking a tab writes the fragment

- **GIVEN** a shell with `tabInFragment`
- **WHEN** the reader picks the tab `sjablonen`
- **THEN** the address fragment is `#sjablonen` and the query string is unchanged

#### Scenario: Back returns to the previous tab

- **GIVEN** a shell with `tabInFragment` on its first tab
- **WHEN** the reader picks `sjablonen`, then `delen`, then goes Back
- **THEN** each pick added one history entry and the `sjablonen` tab is open again

#### Scenario: Back from the first pick returns to the landing tab

- **GIVEN** a shell with `tabInFragment` loaded on an address without a fragment, on its first tab
- **WHEN** the reader picks `delen`, then goes Back (the fragment becomes empty)
- **THEN** the first tab is open again and `tab-change` is emitted with its id

#### Scenario: The fragment changes

- **GIVEN** a mounted shell with `tabInFragment` on its first tab
- **WHEN** the fragment becomes `#delen` (Back, Forward or a link)
- **THEN** the `delen` tab opens and `tab-change` is emitted with `delen`

#### Scenario: A fragment that names no tab

- **GIVEN** a mounted shell with `tabInFragment`
- **WHEN** the fragment becomes `#elsewhere`
- **THEN** the open tab does not change

#### Scenario: Without tabInFragment

- **GIVEN** a shell without `tabInFragment` and an address ending in `#delen`
- **THEN** the first tab is open, and picking a tab writes `?tab=<id>`, as before
