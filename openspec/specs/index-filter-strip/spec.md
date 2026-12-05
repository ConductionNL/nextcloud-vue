# index-filter-strip Specification

## Purpose

TBD - created by archiving change filter-strip-board-pills. Update Purpose after archive.

## Requirements

### Requirement: The filter strip stands under the toolbar in the board's pills

The filter strip SHALL stand between the toolbar and the list, also on a page with a side panel. Its pills SHALL be
34px, radius 17, outlined, 14px at 600, the active one in ink, also where the server's plain button rule applies.

#### Scenario: PqWachtrij channel strip

- **GIVEN** the queue with `filterStrip` on `channel` and the "Team vandaag" side panel
- **THEN** "Alle", "Telefoon", "E-mail" and "Balie" stand under the quick filters as outlined 17px pills, not under the
  list as tonal 8px buttons

### Requirement: A filter strip pill can gather several values

A `filterStrip` option MAY name `values`, a list of stored values, in place of `value`. The pill SHALL count the rows
whose field holds any of them, picking it SHALL filter the field on that list, and it SHALL show pressed while the
field's filter is that list.

#### Scenario: Board PqWachtrij channel strip

- **WHEN** the queue declares the option Telefoon with values `phone` and `telefoon`
- **THEN** the Telefoon pill counts the request on `phone` and the contact moment on `telefoon`
- **AND** picking it lists both

### Requirement: The filter strip pills stand 8px apart

The filter strip's pills SHALL stand 8px apart, also where the server's plain button rule adds a margin, and the active
pill SHALL draw no edge.

#### Scenario: PqWachtrij channel strip

- **GIVEN** the queue with `filterStrip` on `channel`
- **THEN** "Alle", "Telefoon", "E-mail" and "Mijn Zuiddrecht" stand 8px apart and "Alle", the active one, has no edge
