# ai-chat-companion Specification

## Purpose

TBD - created by archiving change ai-chat-panel-dutch. Update Purpose after archive.

## Requirements

### Requirement: The chat panel reads in Dutch

Every string the AI chat panel translates SHALL have a Dutch and an English catalogue entry.

#### Scenario: An empty case chat
- GIVEN a Dutch user opens the assistant on a case with no conversation yet
- THEN the empty chat reads "Stel een vraag over wat u nu bekijkt."

### Requirement: The companion reads in the user's language on any page

CnAiCompanion SHALL provide `cnTranslate` to its descendants. A label the host's `cnTranslate` translates SHALL keep the
host's text; any other label SHALL be read from the library's catalogue, registered once for the page when no other
library surface registered it.

#### Scenario: Mounted by Hermiq on another app's settings page

- **GIVEN** a Dutch user on a page with no CnAppRoot
- **WHEN** the companion is mounted
- **THEN** its button is labelled "AI-chat openen"
