# credentials-settings Specification

## Purpose

TBD - created by archiving change r4-object-lock-url-and-credentials-copy. Update Purpose after archive.

## Requirements

### Requirement: The Credentials intro follows the Conduction voice

The intro text of `CnCredentials`, for the personal and the organisation scope,
SHALL contain no em-dash, SHALL keep each sentence under 16 words, and SHALL
have an English and a Dutch catalogue entry.

#### Scenario: A person opens Credentials in an app's user settings

- **GIVEN** the user settings dialog of pipelinq or dossiq
- **WHEN** the person opens Credentials
- **THEN** the intro reads "Apps sometimes act for you on an external service. You give the secret to Nextcloud once, and Keepiq keeps it in an encrypted vault. …" with no em-dash
- **AND** a Dutch user sees the Dutch text

### Requirement: The credentials copy shows the app's display name

The credentials section SHALL name the app by the given display name when that is not empty and not the app id, else
by the name of the app in Nextcloud's app menu, else by the app id with a capital. It SHALL NOT show the bare app id.

#### Scenario: An app without a display name

- **GIVEN** the section is mounted with app id "launchpad" and the name "launchpad"
- **AND** Nextcloud's app menu lists the app as "Startpagina"
- **WHEN** the section renders
- **THEN** the heading reads "What Startpagina uses"

#### Scenario: An app the menu does not list

- **GIVEN** app id "launchpad" and no menu entry
- **WHEN** the section renders
- **THEN** the heading reads "What Launchpad uses"
