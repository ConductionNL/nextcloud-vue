## ADDED Requirements

### Requirement: A group in the Settings foldout keeps its children

A menu entry with `children[]` in `section: "settings"` SHALL render its visible children under it in the Settings foldout, ordered and filtered by permission and `visibleIf` exactly as a group in the main list, and SHALL fold and unfold like a group in the main list. When the entry marked current is a child of such a group, CnAppNav SHALL open the foldout and the group so the current entry is visible.

#### Scenario: A configuration group in the foldout shows its entries

- **GIVEN** a menu group Configuration in `section: "settings"` with the children Administrations and Access grants
- **WHEN** the reader unfolds Settings and opens Configuration
- **THEN** Administrations and Access grants are listed under Configuration and each links to its page

#### Scenario: A child page opens the foldout and its group

- **GIVEN** the same menu
- **WHEN** the reader opens the Administrations page
- **THEN** the Settings foldout is open, Configuration is open, and Administrations is the current entry
