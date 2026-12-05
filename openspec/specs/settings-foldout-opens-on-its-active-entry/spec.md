# settings-foldout-opens-on-its-active-entry Specification

## Purpose

TBD - created by archiving change settings-foldout-opens-on-its-active-entry. Update Purpose after archive.

## Requirements

### Requirement: The Settings foldout is open on a page whose entry it holds

When the menu entry CnAppNav marks as current is one of the entries the Settings foldout renders, CnAppNav SHALL open the foldout when it mounts and whenever the route changes onto such an entry, so the current entry is visible. CnAppNav SHALL NOT close the foldout when the route leaves it, and SHALL leave it closed on a page whose entry is outside the foldout.

#### Scenario: The Marketplace opens with Settings unfolded

- **GIVEN** a menu entry Marketplace in `section: "settings"`
- **WHEN** the reader opens its page
- **THEN** the Settings foldout is open and Marketplace is the current entry

#### Scenario: A page outside the foldout leaves it closed

- **GIVEN** the same menu and a main entry Dashboards
- **WHEN** the reader opens the Dashboards page
- **THEN** the Settings foldout stays closed
