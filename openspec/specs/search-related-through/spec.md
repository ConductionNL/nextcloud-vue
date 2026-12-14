# search-related-through Specification

## Purpose

TBD - created by archiving change search-related-through. Update Purpose after archive.

## Requirements

### Requirement: A search result names the object it belongs to through a join

A search kind with `relatedThrough` SHALL read, for each result, the join row whose `field` is the result's id, read the object its `target` names from `targetSchema` as the reader, and fill the linked, subtitle and href templates with that object as `{as}`. A result without a join row, or whose owner the reader cannot read, SHALL show no link and no href, and its subtitle SHALL fall back to `subtitleField` (else empty).

#### Scenario: A case document
- GIVEN a Documents kind over `informatieobject` with relatedThrough `{ schema: zaakinformatieobject, field: informatieobject, target: case, targetSchema: case, as: case }`, linkedTemplate "Case {case.identifier}" and href "/apps/dossiq/cases/{case.id}"
- WHEN the search finds "Testaanvraag kapvergunning.pdf" on case 2026-0110
- THEN its Linked cell reads "Case 2026-0110" and it opens /apps/dossiq/cases/<case id>

#### Scenario: A case the reader may not read
- GIVEN the same kind, and a document whose case answers the reader 404
- THEN the result shows, with an empty Linked cell, no href and no case in its subtitle
