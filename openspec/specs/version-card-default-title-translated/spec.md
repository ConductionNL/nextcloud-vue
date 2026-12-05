# version-card-default-title-translated Specification

## Purpose

TBD - created by archiving change version-card-default-title-translated. Update Purpose after archive.

## Requirements

### Requirement: The version card's default titles read in the user's language

CnVersionInfoCard SHALL translate its default section title, description and card heading when it renders, after the
library catalogue is registered, and CnAdminSettingsShell SHALL leave the version card's default title to the card.

#### Scenario: The shell is the first library surface on a Dutch admin page

- **WHEN** an admin page mounts CnAdminSettingsShell without `versionTitle` and the user's language is Dutch
- **THEN** the version card is titled "Versie-informatie"

#### Scenario: An app passes its own title

- **WHEN** an app passes `versionTitle` or `title`
- **THEN** the card shows that title unchanged
