# manifest-delta-merge Specification

## Purpose

TBD - created by archiving change delta-query-presets-by-id. Update Purpose after archive.

## Requirements

### Requirement: An index page's query presets merge by id

`mergeManifestDelta` SHALL merge an index page's `config.queryPresets` by `id`: a delta entry whose `id` matches a base
preset SHALL be merged into it, a new `id` SHALL be appended, and `$op: remove` SHALL delete the matching preset.

#### Scenario: A delta retitles one preset
- **GIVEN** a page with presets `organisations` and `people`
- **WHEN** a delta sets `{ id: 'organisations', title: 'Ondernemingen' }`
- **THEN** the `organisations` preset SHALL read "Ondernemingen" and keep its columns and match
- **AND** the `people` preset SHALL be unchanged
