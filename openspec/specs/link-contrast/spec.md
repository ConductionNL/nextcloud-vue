# link-contrast Specification

## Purpose

TBD - created by archiving change links-readable-on-the-page. Update Purpose after archive.

## Requirements

### Requirement: A link on the page background is drawn in a text colour for that background (REQ-LRP-001)

A link that sits on the page background MUST NOT take `--color-primary-element-text-dark` or
`--color-primary-element-text` as its colour: those are text colours for a primary fill. It MUST take
`--color-primary-element-light-text` or `--color-main-text`.

#### Scenario: A related object link on a white page

- **GIVEN** the default light theme
- **WHEN** a contact page shows its related objects
- **THEN** each link MUST meet a contrast of 4.5:1 against the page
