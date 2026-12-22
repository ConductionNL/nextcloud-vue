# field-list

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [abstract-field-list-table](../../changes/archive/2026-12-05-abstract-field-list-table/), [abstract-field-list](../../changes/archive/2026-12-05-abstract-field-list/)

## Purpose

Draw the entries of a field-list as a table with a row menu, a warning band and an add button, from configuration.

## Requirements

### Requirement: A field list can be drawn as a table

With `content.variant: "table"` and `content.columns`, the `field-list` widget SHALL draw a header row and one table
row per entry with the configured columns, a status pill for a `pill` column and a bold cell for a `strong` column.
Without `variant` the list rows SHALL stay as they are.

#### Scenario: Domeinen

- **GIVEN** two domains and columns Domein, Status (pill) and Certificaat
- **WHEN** the widget renders with `variant: "table"`
- **THEN** a table with a header row and two rows shows, each status as a pill

### Requirement: A table row has a menu, and a detail line is a warning band

In the table variant each row SHALL have a "..." menu named after the row holding its row actions (except those with
`placement: "band"`) and remove. A row's `detail` line SHALL be drawn as a warning band under the table, with the row
actions marked `placement: "band"` as buttons.

#### Scenario: A domain waiting for verification

- **GIVEN** an unverified domain with a detail line and a band action "Check again"
- **WHEN** the widget renders
- **THEN** the band shows the line under the table and the button runs the action for that row

### Requirement: The add form can open from a button

With `add.trigger: "button"` the add form SHALL show only after the button (above the rows with
`add.placement: "header"`, else below them) is pressed and SHALL close after a successful add.

#### Scenario: Inlogwijze toevoegen

- **WHEN** the person presses the header button and adds an entry
- **THEN** the form opens, the entry is saved with one PATCH and the form closes

### Requirement: A field list draws the entries of one object field

The `field-list` widget SHALL draw one row per entry of `objectData[content.field]`: a title (`row.title`, else
`row.titleFallback`), optional initials, a meta line, a pill, an aside text and a detail line (`{path}` template, shown
when `when` matches and every placeholder has a value), as configured. `rowSource` entries SHALL be merged over the
stored entries by `key` for display. An empty field SHALL show `emptyText`.

#### Scenario: A portal's domains

- **GIVEN** two domains, one not verified, and a detail template for unverified ones
- **WHEN** the widget renders
- **THEN** the unverified domain shows its TXT record line and the verified one does not

### Requirement: A field list saves one field with one PATCH

Every add and remove SHALL re-read the stored object and PATCH only `content.field`, with the change applied to the
stored list. A refused PATCH SHALL show the server's message and keep the list as stored.

#### Scenario: Adding an administrator

- **GIVEN** the stored list holds an entry added by someone else since the page loaded
- **WHEN** the user adds "lars"
- **THEN** the PATCH carries the stored entries plus "lars"

### Requirement: A field list adds and removes entries

The add form SHALL validate `required` and `pattern` before any request, SHALL refuse an entry whose `add.unique` key is
already stored, and SHALL write `add.defaults` with every new entry. With `remove`, each row SHALL have a remove
button named after the row. `readOnly` SHALL hide the form, the remove buttons and the row actions.

#### Scenario: A duplicate

- **WHEN** the user adds a user id that is already listed
- **THEN** nothing is written and the widget says it is already in the list

### Requirement: A field list row can run a configured request

A `rowActions` entry SHALL show on rows matching its `when` and SHALL send its request with `@objectId`,
`@object.<field>` and `@row.<field>` resolved, then read `rowSource` again; an answer's `message` SHALL show as an info
note and a failure as an error note.

#### Scenario: Check a domain again

- **WHEN** the user clicks "Check again" on an unverified domain
- **THEN** the widget POSTs `{ portal: <slug>, hostname: <host> }` to the configured url and re-reads the live state

### Requirement: A field list's add button can sit in the card title row

A field list with `add.trigger: "button"` and `add.placement: "title"` SHALL report its add button on its `header`
event for the card's title row and draw no add button in its body; pressing it SHALL open the add form above the rows,
and pressing it again SHALL close it. A read-only list reports no button.

#### Scenario: A case type's variants

- **GIVEN** the Varianten card with `add.placement: "title"`
- **THEN** "Variant toevoegen" sits beside the card title, and pressing it opens the name and description fields above the variants

### Requirement: A field list entry can be edited, and one entry can be the primary

With `edit`, each row SHALL offer an Edit button named after the row that opens the form prefilled with the entry; saving SHALL replace that entry with one PATCH of the field. A `checkbox` field SHALL store `true` or `false`. A flag in `add.exclusive` that an added or edited entry holds SHALL be cleared on every other entry in the same save. `row.href: { path, scheme }` SHALL link the title to `mailto:` or `tel:` with the value.

#### Scenario: Make the second email the primary
- **GIVEN** two emails, the first primary
- **WHEN** the user edits the second and ticks Primary
- **THEN** one PATCH saves the second as primary and the first as not

### Requirement: A field list links its rows, leads with the object and calls after a save

A field list's `row.href` SHALL make the row title a link when the value at that path is an http(s) or root-relative link, opening an absolute link in a new tab with `noopener noreferrer`, and SHALL draw the title as text otherwise. `lead` SHALL draw a line above the rows, translated, with `{path}` placeholders filled from the object. `afterSave` SHALL be called after every save that went through, with `@objectId` and `@object.<field>` tokens resolved; when it fails, the save SHALL stand and `failureText` SHALL show.

#### Scenario: A dossier's documents link to their publication
- **GIVEN** a read-only list over `subjectReference.items` with `row.href: "url"`
- **THEN** each document with an http(s) url is a link that opens in a new tab
- **AND** a document with a `javascript:` url shows as text

### Requirement: A field list edits list values with choices read from an endpoint

An add field of `type: "multiselect"` SHALL hold a list and SHALL save an emptied list as empty. An add field with `optionsSource` SHALL offer, after its static options, the items read from that endpoint as `{ value: valuePath, label: labelPath }`, each value once, with `@objectId` and `@object.<field>` filled in; a source that cannot be read SHALL leave the static options. A table column SHALL show a list value as its items joined, worded through `map` or the option labels of the add field it names in `labelsFrom`.

#### Scenario: The statuses of a rights row
- **GIVEN** a rights row with statuses `st-1` and `st-2`, and a statuses field whose source reads the case type's statuses
- **THEN** the table shows "Ontvangen, In behandeling"
- **AND** editing the row and clearing the statuses saves `statuses: []`

### Requirement: A table column can be a template

A `field-list` column (or row field) MAY carry `template`: a field template, or a list of them. The cell SHALL show the
first template whose tokens all have a value, and nothing when none does. A column with a template needs no `path`.

#### Scenario: an address on one line, falling back to the place

- **GIVEN** a column `template: ["{address.street} {address.houseNumber}, {address.postcode} {address.place}", "{address.place}"]`
- **WHEN** one entry has a full address and another only a place
- **THEN** the first row reads "Polderweg 5, 8021PD Zwolle" and the second "Kampen"
- @e2e exclude {covered by tests/components/CnFieldListWidgetTemplateColumn.spec.js}

### Requirement: A choice list can take its options from a concept scheme

A `field-list` with `variant: "options"` and `source: { field, schemes, concepts }` SHALL draw a switch between the own
list and a concept scheme. It SHALL be in the scheme mode while `field` holds a value. In the scheme mode it SHALL NOT
draw the own rows, add or remove; it SHALL offer the schemes read from `schemes.url` and list the chosen scheme's
concepts from `concepts.url` read-only. Choosing a scheme SHALL save `field` with one PATCH; choosing the own list SHALL
save `field` as null and SHALL leave the own options as stored. When both the own list and `field` hold a value the
card SHALL warn that the scheme wins.

#### Scenario: A field bound to a scheme
- **GIVEN** Soort bouwwerk names the scheme Bouwwerken (Woning WON, Dakkapel DAK) and has no own options
- **WHEN** the Keuzelijst card shows it
- **THEN** it lists Woning WON and Dakkapel DAK without grips, and "Begrippenlijst" is pressed

#### Scenario: Back to the own list
- **GIVEN** a field with own options Woning and a scheme
- **WHEN** the author presses "Eigen lijst"
- **THEN** one PATCH saves `conceptScheme: null` and the card lists Woning again

### Requirement: A choice list option can be given a code

A `field-list` with `variant: "options"` and `code: { field, editable: true }` SHALL draw each own option's code as a
short input (at most `code.maxLength` characters, default 12) instead of a chip. Changing a code SHALL re-read the
record and save the whole map at `code.field`, from the option's value to its code, with one PATCH; the other codes
SHALL stay as stored, and an emptied code SHALL remove the option from the map. Without `editable`, on a read-only
list, or in the concept scheme mode the code SHALL stay a chip.

#### Scenario: Giving an option a code
- **GIVEN** Soort bouwwerk with options Woning (code WON) and Bijgebouw (no code)
- **WHEN** the author types BIJ beside Bijgebouw
- **THEN** one PATCH saves `enumCodes: { Woning: WON, Bijgebouw: BIJ }`

#### Scenario: Clearing a code
- **GIVEN** Woning has the code WON
- **WHEN** the author empties its code
- **THEN** one PATCH saves `enumCodes` without Woning
