# related-objects Specification

## Purpose

Draw a record's related objects by relation type, as the boards do.

## Requirements

### Requirement: Related objects can be grouped by relation type under headings

With `groupByRelation`, CnRelatedObjectsWidget SHALL split its Objects group into one group per `relation.displayLabel` on the uses/used rows (through the host translate), in first-seen order, keeping rows without a label in Objects. With `layout: "sections"` it SHALL draw every visible group under its own heading in one list instead of tabs. A group with an action (`groupActions[<key>]`, or an extra section's `action`) SHALL show it on its heading; pressing it SHALL dispatch the action and emit `group-action`. Without these keys the widget SHALL render as before.

#### Scenario: Related cases

- **GIVEN** a case related to one case as "Onderwerp van deze zaak" and another as "Wacht op", and a host section "Gepland vervolg" with the action "Vervolg plannen"
- **WHEN** the widget renders with `groupByRelation` and `layout: "sections"`
- **THEN** three headings show in that order, each over its cases, and "Vervolg plannen" sits on the last heading

### Requirement: Related objects can be grouped by the property that holds them

An `includeGroups` entry SHALL be either a group key (`objects`, `files`, a leaf group) or `{ key, label, icon? }` naming a relation property of the record. With one or more property entries, CnRelatedObjectsWidget SHALL fetch the Objects rows and split them into one group per entry, in the declared order, holding the outgoing rows whose `relation.property` is that key, under the entry's label through the host translate. Rows that no entry names and incoming rows SHALL be left out, and a group without rows SHALL be hidden. Plain keys in the same list SHALL keep working as before.

#### Scenario: A character's build

- **GIVEN** a character whose `skills` holds "Herbalism", whose `items` holds "Healing kit", and which an XP award points at
- **WHEN** the widget renders with `includeGroups: [{ key: "skills", label: "Skills" }, { key: "items", label: "Items" }, { key: "conditions", label: "Conditions" }]`
- **THEN** a "Skills" group shows "Herbalism" and an "Items" group shows "Healing kit", the XP award shows nowhere, there is no "Conditions" group and no "No relations yet"

### Requirement: Related objects can start with configured link rows

The related-objects card MUST draw its `links` above the related objects. A row MUST be drawn only once all of its label's placeholders are filled from its endpoint.

#### Scenario: The lead's related links
- GIVEN links "Prospect data from the KVK", "{earlier}" and "Hours on this lead: {hours}" over a summary endpoint
- THEN the card starts with those three rows, filled

### Requirement: A related section shows once its own request answered

When a section has answered and others are still loading, the card MUST name the sections still loading instead of showing "Loading …".

#### Scenario: Slow uses and used
- GIVEN relations and files answered empty, and uses and used still loading
- THEN the card reads "Still loading: Objects"

### Requirement: Related records can be a plain list of links

A related widget with `layout: "links"` SHALL list the rows of the host's sections as plain links, one per line, the
label and the meta joined by a comma, and SHALL fall back to the related objects when the host declares no sections.
It SHALL offer "Show all" when the record has relations of its own, which opens the tabbed view. A reference section
with `labelTemplate` SHALL be named by that template filled from the referenced record, and `sectionOrder` (keys) SHALL
order the host's sections, the keys it leaves out after the named ones in their declared order.

#### Scenario: A receipt's related records

- **GIVEN** a transaction with a shift reference named "Shift {floatAt|date}, {drawer}" and a refund source
- **WHEN** the related widget has `layout: "links"`
- **THEN** it lists "Refund RF-2026-0058, pending" and "Shift 7 okt, Balie 2" as links, without tabs or a count
- **AND** "Show all" opens the tabbed view
