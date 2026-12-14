# index-page-keeps-its-place-on-back Specification

## Purpose

How an index page keeps its scroll position when the reader opens a record from it and comes back with the browser back step, so a list stays a place to work from.

## Requirements

### Requirement: An index page keeps its place for the way back

When a reader leaves an index page for a record and comes back with Back (or forward), the page SHALL be scrolled to where the reader left it, once its rows are shown. A fresh visit (menu, link, new address) SHALL open at the top. When the reader scrolls before the rows arrive, the page SHALL NOT move.

#### Scenario: Back returns to the fortieth case
- **GIVEN** a handler scrolled down the case list and opened a case
- **WHEN** they go Back
- **THEN** the list SHALL be scrolled to where it was

#### Scenario: The menu opens the list at the top
- **GIVEN** the same list left scrolled
- **WHEN** the handler opens it again from the menu
- **THEN** the list SHALL open at the top

@e2e exclude Asserted in tests/components/CnIndexPageScrollMemory.spec.js; live in dossiq tests/e2e/case-page-and-list-as-a-place.spec.ts after the raise.
