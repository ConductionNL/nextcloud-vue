# board-share-field-focus-edge Specification

## Purpose

TBD - created by archiving change board-share-field-focus-edge. Update Purpose after archive.

## Requirements

### Requirement: The share field keeps the field focus edge

In the board look the share field's search input SHALL keep its own 1px primary edge and the theme's focus rings while focused, and the toggle SHALL draw no ring of its own.

#### Scenario: DqFilterDelen

- GIVEN the share dialog of a saved view with "han" typed
- THEN the field reads 40 high with a 1px rgb(54, 105, 165) edge, and no 2px main-text ring around it
