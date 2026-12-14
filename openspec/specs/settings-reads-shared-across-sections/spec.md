# settings-reads-shared-across-sections Specification

## Purpose

Settings sections that read the same URL at the same moment share one request, so a settings page sends each read once.

## Requirements

### Requirement: Sections on one settings target share its read

CnSettingsFieldsSection SHALL join an identical settings GET that is still in flight, from another section or from any
caller using `sharedSettingsRead`, instead of sending its own. Only an in-flight read SHALL be shared: a read that starts
after an earlier one has answered SHALL send a new request. A section's reload after its own save or action SHALL send
its own request and SHALL NOT join a read that was already in flight.

#### Scenario: Five cards on the same target

- **WHEN** an admin page mounts five sections that all read `/apps/dossiq/api/settings`
- **THEN** one GET to `/apps/dossiq/api/settings` is sent and every section fills its fields from it

#### Scenario: A read after the first one answered

- **WHEN** a section loads after the page's first read of the target has answered
- **THEN** it sends a new GET and shows the values stored now

#### Scenario: A reload after a save

- **WHEN** a section reloads quietly after its save while another section's read of the same target is still in flight
- **THEN** the reloading section sends its own GET

#### Scenario: A failed shared read

- **WHEN** the shared read of the section's own target fails
- **THEN** every section that joined it shows that the settings could not be loaded
