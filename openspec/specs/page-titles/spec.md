# page-titles Specification

## Purpose

TBD - created by archiving change page-titles-name-the-page. Update Purpose after archive.

## Requirements

### Requirement: The tab title names the page (REQ-PGT-001)

A page rendered by `CnPageRenderer` MUST set the document title to its translated manifest `title` followed by the
title Nextcloud rendered for the app, joined by " - ". A page without a title MUST leave the Nextcloud title as it
is. When the renderer unmounts, the title MUST return to the title it found.

#### Scenario: An index page names itself

- **GIVEN** the app's Nextcloud title "Pipelinq - Nextcloud" and the page `Clients` titled "Residents and businesses"
- **WHEN** a user opens `/clients`
- **THEN** the document title MUST read "Residents and businesses - Pipelinq - Nextcloud"

### Requirement: A detail page names its record (REQ-PGT-002)

A `CnDetailPage` that the renderer shows MUST put the record's display name in front of the page title once the
record has loaded, and MUST take it out when it unmounts. A `CnDetailPage` outside the renderer MUST NOT change the
document title.

#### Scenario: A client page names the client

- **GIVEN** the detail page `ClientDetail` titled "Client"
- **WHEN** a user opens the client "Slagerij Van der Berg"
- **THEN** the document title MUST read "Slagerij Van der Berg - Client - Pipelinq - Nextcloud"

### Requirement: The environment prefix stays in front (REQ-PGT-003)

When the title starts with an environment prefix of `CnEnvironmentBanner` (`[DEV]`, `[TEST]`, `[ACC]`), a title
written by the renderer MUST keep that prefix in front and MUST NOT take it into the base title.

#### Scenario: The acceptance environment

- **GIVEN** the document title "[ACC] Pipelinq - Nextcloud"
- **WHEN** a user opens `/clients`
- **THEN** the document title MUST read "[ACC] Residents and businesses - Pipelinq - Nextcloud"
