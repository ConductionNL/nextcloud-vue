# register-mapping Specification

## Purpose

The register configuration looks like the drawn board and loads only what it shows.

## Requirements

### Requirement: The board look draws one open group and compact rows

In the board look `CnRegisterMapping` SHALL draw one group open: its name as a level-3 heading, a status chip, the register select labelled above, and a table with the columns "Soort object" and "Schema" where a configured type shows a check icon before its schema. The table SHALL list `boardRowLimit` types (default 4, 0 lists all) and count the rest in a line with a button that lists them all. Every other group SHALL be a row button with a chevron, its name, its type count and a status chip; the button SHALL open that group. The chip SHALL read "Alle soorten ingesteld" on the open group and "Ingesteld" on a row when every type is set, "Niet ingesteld" when none is, and "N van M ingesteld" otherwise. The save button SHALL sit at the end of the section, not in its header. The default look SHALL render as before.

#### Scenario: Pipelinq's admin page

- **GIVEN** pipelinq's mapping in the board look with Pipelinq Objects fully set and Projects not set
- **THEN** Pipelinq Objects is open with "Alle soorten ingesteld", four rows and "En nog 10 soorten in deze groep, allemaal ingesteld."
- **AND** Projects is a row reading "3 soorten" and "Niet ingesteld"
- **WHEN** the administrator activates the Projects row
- **THEN** Projects is the open group and Pipelinq Objects becomes a row

### Requirement: Only mapped registers have their schemas fetched

`CnRegisterMapping` SHALL list the registers without expanding their schemas, and SHALL fetch schemas only for the register ids the configuration maps, through `registers/{id}/schemas`, falling back to `registers/{id}?_extend[]=schemas` on a 404. A register id that appears in a later configuration, or is chosen in the select, SHALL have its schemas fetched then. Each register's schemas SHALL be fetched at most once at a time.

#### Scenario: A busy instance

- **GIVEN** 56 registers and a configuration mapping register 18
- **WHEN** the mapping mounts
- **THEN** it requests `registers` without `_extend` and `registers/18/schemas`, and no other register's schemas

### Requirement: Register groups start closed with their count

When `CnRegisterMapping` holds more than one group (or `collapseGroups` is true), each group's header SHALL be a button inside a level-4 heading with `aria-expanded` and `aria-controls`, showing the group name and its configured count. Every group SHALL start closed, and a click or Enter on the button SHALL open or close that group alone. A closed group SHALL keep its unsaved choices. With one group, or `collapseGroups` false, the groups SHALL render open without a button, as before.

#### Scenario: Pipelinq's admin page

- **GIVEN** a register mapping with the groups Pipelinq Objects (2 of 8 configured), Point of Sale, Appointment Booking and Marketing
- **THEN** the card shows four closed headings reading "2/8 configured", "0/4 configured", "0/3 configured", "0/3 configured"
- **WHEN** the administrator presses Enter on Point of Sale
- **THEN** that group opens and the others stay closed

### Requirement: A configuration that arrives while the registers load still gets its schemas

When the registers have loaded, CnRegisterMapping SHALL read the schemas of every register the current configuration maps.

#### Scenario: dossiq admin
- GIVEN the configuration arrives after mount, while the registers request is pending
- THEN the mapped register's schemas are read and the schema selects offer them

### Requirement: The register select has one label

The register select of a register mapping group SHALL carry one visible label, NcSelect's `inputLabel`, which names the combobox for assistive technology.

#### Scenario: One group

- **GIVEN** a register mapping with one group
- **THEN** "Register" shows once above the select and the combobox is named "Register"

### Requirement: A closed group row is a 40px list row

In the board look a closed register group SHALL draw as a row at least 40px high with square corners and a rule under it.

#### Scenario: The admin page lists the point-of-sale group

- **GIVEN** the register mapping in the board look with Kassa closed
- **WHEN** the admin page renders
- **THEN** the Kassa row SHALL be 40px high with square corners
