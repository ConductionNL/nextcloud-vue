# settings-reads-seeded-from-the-page Specification

## Purpose

A settings page can hand its sections the answers to their first reads, delivered with the page itself, so the sections render without sending those reads again.

## Requirements

### Requirement: A page can hand over the settings answers it already has

`seedSettingsReads(answers)` SHALL take settings response bodies keyed by app path. The first read through
`sharedSettingsRead` of a seeded URL that is not `fresh` SHALL resolve with `{ data: <body> }` without sending a request,
and every read that joins it while it is in flight SHALL get the same answer. A seed SHALL be used at most once. A `fresh`
read of a seeded URL SHALL drop the seed and send its own request. `undefined` and `null` bodies SHALL be ignored.

#### Scenario: Sections on a seeded target

- **WHEN** a page seeds `/apps/dossiq/api/settings` and then mounts sections that read it
- **THEN** no GET to `/apps/dossiq/api/settings` is sent and the sections fill their fields from the seeded body

#### Scenario: A read after the seed was used

- **WHEN** a section reads a seeded target after the seeded read has answered
- **THEN** it sends a GET and shows the values stored now

#### Scenario: A reload after a save

- **WHEN** a section reloads with `fresh` while its target still holds an unused seed
- **THEN** it sends its own GET, and a later read sends a GET too
