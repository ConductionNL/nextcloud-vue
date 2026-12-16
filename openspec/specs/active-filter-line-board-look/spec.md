# active-filter-line-board-look

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [screens-active-filter-line-parity](../../changes/archive/2026-12-05-screens-active-filter-line-parity/), [active-chip-group-name-over-bare-facet](../../changes/archive/2026-12-05-active-chip-group-name-over-bare-facet/)

## Purpose

The Active line and the Filter badge of the board toolbar, as PqLeads,
PqTickets and DqZaken draw them.

## Requirements

### Requirement: A quick filter with an active label joins the Active line

Under the board look, a selected quick filter whose entry declares
`activeLabel` SHALL add a chip to the Active line with that text run through
the app's translate, before the facet chips, and SHALL count on the Filter
badge. A selected tab without `activeLabel` SHALL add no chip. Removing the
chip SHALL, with one tab selectable, select the default tab (`default: true`,
else the first) unless that tab is the removed one or declares an
`activeLabel` itself, in which case no tab SHALL be selected; with several
tabs selectable it SHALL drop the tab from the selection. Clear all SHALL do
the same for every quick-filter chip. Without the board look nothing SHALL
change.

#### Scenario: PqLeads

- **GIVEN** quick filters "Open" (default, `activeLabel: "Pipeline: Sales"`) and "Won", with "Open" selected, in Dutch
- **WHEN** the list renders under the board look
- **THEN** the Active line reads "Actief: Pijplijn: Verkoop ×, Alles wissen" and the Filter badge reads 1

#### Scenario: Removing it

- **GIVEN** that chip
- **WHEN** the person removes it
- **THEN** no tab is selected, the list refetches without the tab filter and the badge disappears

#### Scenario: An All tab

- **GIVEN** dossiq's "All" tab with a non-empty filter and no `activeLabel`, selected
- **WHEN** the list renders
- **THEN** the Active line shows no chip for it

### Requirement: An active chip names the value, not its id

The Active line SHALL name each value of an active filter by, in order: the
label of the referenced object when the property is a reference (resolved in
the same batch as reference columns, with `title`, `name` or `@self.name`
when no column names a label field), the facet bucket's `label`, the schema
property's `oneOf` entry `title` (translated), else the value as written.

#### Scenario: A case type from a menu preset

- **GIVEN** `?caseType=3c0f5a00-...` on a list whose `caseType` property references the case type schema
- **WHEN** the label has resolved
- **THEN** the chip reads "Zaaktype: Woo-verzoek", not the id

### Requirement: The filter vocabulary names the end of the month

The filter token vocabulary SHALL include `@monthEnd`, the last day of the
current month, and `@nextMonthStart`, the first day of the next month, both
as `YYYY-MM-DD` in local time, in every place the filter tokens resolve and
in the manifest schema's filter token pattern.

#### Scenario: Closes this month

- **GIVEN** `filter: { expectedCloseDate: { gte: "@monthStart", lte: "@monthEnd" } }` on 9 October 2026
- **WHEN** the list fetches
- **THEN** it asks for dates from 2026-10-01 up to and including 2026-10-31

### Requirement: A facet label that repeats the value does not name the chip

An Active-line chip SHALL use a facet bucket's label only when it differs from the value. When the bucket's label repeats
the value, the chip SHALL be named as without a facet: a group's display name, an option title or a declared label.

#### Scenario: DqTeamwachtrij

- GIVEN the team queue filtered on group zuiddrecht-vergunningen (display name "Vergunningen") and a facet bucket labelled with the id
- THEN the Active line reads "Team: Vergunningen"

### Requirement: A token or operator filter value is named in words

An active filter chip whose value is a filter token or an operator SHALL name it in words and SHALL NOT look the value up as a user or group: `@me` reads "me", `@myTeam` "my team", `IS NULL` "not set" and `IS NOT NULL` "set". Any other `@` token on a user or group filter SHALL show as written, without a lookup. A label the page gives in `filterLabels` SHALL still win.

#### Scenario: An unassigned filter
- **GIVEN** an index page filtered on `assignee: IS NULL`, where `assignee` is a `nextcloud-user` reference
- **WHEN** the active filter line draws the chip
- **THEN** it SHALL read "not set"
- **AND** no `core/autocomplete/get` request SHALL be sent for "IS NULL"

#### Scenario: My team
- **GIVEN** an index page filtered on `assignedGroup: @myTeam`, where `assignedGroup` is a `nextcloud-group` reference
- **WHEN** the active filter line draws the chip
- **THEN** it SHALL read "my team"
- **AND** no group name lookup SHALL be sent for "@myTeam"

@e2e exclude Asserted in tests/components/CnIndexPageActiveChipToken.spec.js; the lookups are mocked there.

### Requirement: A page names its filters

An index page MAY declare `filterLabels`, an object keyed by filter key whose
entries hold an optional `label` (the field) and an optional `values` object
(value to text). The Active line SHALL name the field by that `label` and a
value by its `values` entry, both run through the app's translate, before any
other source. Without an entry the field SHALL be named by the schema
property's title, else, on a named source, by the title of the `sidebar.fields`
entry, else by the key; a value without an entry SHALL be named as the
requirement "An active chip names the value, not its id" says, with a named
source's `enumLabels` before the raw value.

#### Scenario: Open cases from a link

- **GIVEN** `filterLabels: { isFinalStatus: { label: "Status", values: { "false": "Ongoing" } } }` and the address `?isFinalStatus=false`, in Dutch with "Ongoing" translated to "lopend"
- **WHEN** the cases list renders under the board look
- **THEN** the Active line reads "Status: lopend"

#### Scenario: A named source without filterLabels

- **GIVEN** a task list whose `sidebar.fields.priority` has title "Priority" and `enumLabels: { high: "High" }`, filtered on `priority=high`
- **WHEN** the list renders
- **THEN** the chip reads "Priority: High", not "priority: high"

### Requirement: A range is one chip

A range filter SHALL show as one chip: a value with `from` and/or `to`, and the
keys `<key>[gte]`/`<key>[gt]` and `<key>[lte]`/`<key>[lt]` taken together
under `<key>`. The chip SHALL read "{from} through {to}", "from {from}" or "up to
{to}" through the library's translate. A date end SHALL be written in the
person's locale with day and month, the month only once when both ends share
month and year, and the year only when an end is not in the current year.
Removing the chip SHALL clear every key it stands for.

#### Scenario: Tasks due this month

- **GIVEN** `filterLabels: { dueAt: { label: "Deadline" } }` and `?dueAt=2026-10-01..2026-10-31` on 22 October 2026, in Dutch
- **WHEN** the task list renders
- **THEN** the Active line reads "Deadline: 1 tot en met 31 oktober"

#### Scenario: A header range filter

- **GIVEN** active filters `deadline[gte]: 2026-10-01` and `deadline[lte]: 2026-11-15` on a schema whose `deadline` is titled "Deadline", in English
- **WHEN** the list renders
- **THEN** there is one chip, "Deadline: October 1 through November 15", and removing it clears both keys

### Requirement: Several values read as a list

When an active filter holds several values, its chip SHALL join their names
as a conjunction list in the person's locale (`Intl.ListFormat`, type
`conjunction`): "actief en verlopend" in Dutch, "active and ending" in
English, "a, b en c" for three. Where the environment has no
`Intl.ListFormat`, the names SHALL be joined with ", ".

#### Scenario: DqContracten

- **GIVEN** `?status[]=active&status[]=ending` and `filterLabels: { status: { values: { active: "active", ending: "ending" } } }`, in Dutch with those translated to "actief" and "verlopend"
- **WHEN** the contracts list renders
- **THEN** the chip reads "Status: actief en verlopend"

### Requirement: A range from today is named in words

A `filterLabels` entry MAY set `relative: true`. Its range chip SHALL then,
judged against today in the person's time zone (an `@today` token counts as
the date it resolves to), read "today" for a range from today to today or to
tomorrow, "within {n} days" for a range from today to n days on, and "this
week" for Monday to Sunday (or to next Monday) of the current week, through
the library's translate; any other range SHALL read as dates. Without
`relative` the chip SHALL read as dates.

#### Scenario: DqFilterInMenu

- **GIVEN** the saved view "Termijn deze week" with `deadline[gte]: @today` and `deadline[lt]: @today+7d`, and `filterLabels: { deadline: { label: "Due by", relative: true } }`, in Dutch
- **WHEN** the view is applied
- **THEN** the chip reads "Deadline: binnen 7 dagen"

### Requirement: A group filter is named by the group's display name

When a filter holds Nextcloud group ids (its column draws the group cell,
`widget: "group"`, or its schema property marks a group), the Active line SHALL
name each value by the group's display name, looked up once per id per page
as the group cell does, and SHALL show the id until the name is known or when
the group cannot be found. A `filterLabels` value entry SHALL still win.

#### Scenario: The team queue
- **GIVEN** the team queue view with `assignedGroup: "@myTeam"` resolved to `zuiddrecht-woo-en-informatie`, whose display name is "Woo en informatie", and `filterLabels: { assignedGroup: { label: "Team" } }`
- **WHEN** the list renders
- **THEN** the chip reads "Team: Woo en informatie"
