# saved-view-menu-settings Specification

## Purpose

A user keeps the views in their menu from the user settings.

## Requirements

### Requirement: A user orders and picks the views in their menu

`CnSavedViewMenuSettings` SHALL list the user's My views menu entries in menu order, each with the page it filters. The
user SHALL be able to reorder them (drag, arrow keys, move buttons), take one out with "Remove from menu" (which never
deletes the view) and add any view they can see on a page that offers saved views: the page's default views and the
saved views that belong on the page, those already in the menu left out. A new view SHALL go to the bottom. Every change
SHALL be stored through the menu holder's `set`.

#### Scenario: Reorder

- **GIVEN** "Woo requests" then "Deadline this week" in the menu
- **WHEN** the user moves "Woo requests" down
- **THEN** the stored list is "Deadline this week", "Woo requests"

#### Scenario: Remove from menu

- **GIVEN** "Woo requests" in the menu
- **WHEN** the user presses "Remove from menu" on it (accessible name "Remove from menu: Woo requests")
- **THEN** the stored list no longer has it and the view itself is untouched

#### Scenario: Add view

- **GIVEN** the Cases page offers the default view "Deadline this week", not in the menu
- **WHEN** the user picks it under "Add view"
- **THEN** it is stored at the bottom of the list

### Requirement: A menu entry says what its view shows and how many

Each row of `CnSavedViewMenuSettings` SHALL say what its view shows and how many records that is, as the board does
("Zaaktype Woo-verzoek, status open · 19 zaken"). The first part SHALL be the view's filters as one sentence-case line
(`summarizeViewFilters`): each filter's field title from the page schema and its values' display names (the referenced
record's name, a `oneOf` title, an `x-enum-labels` label, yes or no), else the page title for a view without filters.
The count SHALL use the page's `countSubtitle`, else "N results"; it SHALL be one request per view with the page's fixed
filter, cached for the session, and SHALL fill in when it arrives without holding up the list. A choice in the picker
SHALL carry the same line without the count.

#### Scenario: DqPersoonlijkeInstellingen "Woo-verzoeken"

- **GIVEN** the view "Woo-verzoeken" filters case type Woo-verzoek and status open, and 19 cases match
- **THEN** its row reads "Zaaktype Woo-verzoek, status open · 19 zaken"

#### Scenario: The count is slow

- **GIVEN** the count request has not answered
- **THEN** the row shows its filter line, and the count joins it when the answer arrives

### Requirement: The user settings dialog offers the views in my menu

CnAppRoot's user settings dialog SHALL draw the Views in my menu section (key `views`) after the app's own sections when
a page of the app offers saved views, and not at all otherwise. `userSettingsSections` SHALL place or hide it like the
other keys.

#### Scenario: An app with saved views

- **GIVEN** an app with an index page that offers saved views
- **WHEN** the user opens the user settings
- **THEN** "Views in my menu" is drawn after the app's own sections

### Requirement: A view summary reads like the Active line

The summary of a saved view (menu settings row, side panel subline) SHALL name each filter and value by the page's
`filterLabels` entry before the schema, SHALL leave out a filter whose `filterLabels` entry says `hidden: true`, and
SHALL ask for a page schema again when an earlier read failed.

#### Scenario: Woo-verzoeken in "Weergaven in mijn menu"

- **GIVEN** a view with `caseType`, `statusHiddenInLists: false` and `isDraft: false`, and a page whose `filterLabels` hide the last two
- **THEN** the row reads "Zaaktype Woo-verzoek · 19 zaken", without the hidden filters or a uuid

### Requirement: A saved view's summary reads tokens and ranges in words

The summary SHALL render `@me`, `@myTeam` and `@today` (with a day shift) in words, and SHALL fold a field's `[gte]`/`[gt]` and `[lt]`/`[lte]` filters into one range named in words ("within 7 days" for a range from today).

#### Scenario: Termijn deze week
- GIVEN filters assignee @me, status open, deadline[gte] @today, deadline[lt] @today+7d
- THEN the line reads "Behandelaar jij, status lopend, deadline binnen 7 dagen"

### Requirement: A filter on a record's identifier reads as the record's name

When a page's `filterLabels[key].reference` names `schema`, `matchField` and `labelField` (and optionally `register`, else the page's), a saved view's filter on `key` SHALL read as the `labelField` of the record whose `matchField` equals the value, under the entry's `label`. A value whose record is not found SHALL read as itself.

#### Scenario: Woo-verzoeken
- GIVEN the Cases page's filterLabels `caseTypeIdentifier: { label: "Case type", reference: { schema: "caseType", matchField: "identifier", labelField: "title" } }`
- AND a saved view filtering `caseTypeIdentifier: "woo-verzoek"`
- THEN its line reads "Zaaktype Woo-verzoek"
