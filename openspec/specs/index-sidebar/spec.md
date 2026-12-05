# index-sidebar Specification

## Purpose

TBD - created by archiving change board-sidebar-filters-as-checkbox-lists. Update Purpose after archive.

## Requirements

### Requirement: The board look draws a short filter as a checkbox list with counts

In the board look the index sidebar SHALL draw a multi-value filter field with at most 12 values as checkbox rows, each
with the value and its facet count, ticked when the value is active; toggling a row SHALL emit the field's new values.
A single-choice field SHALL be a list too, where ticking a row replaces the other; a reference field SHALL be a list
when its facet carries the buckets. A reference without a facet, or a field with more than 12 values, SHALL keep its picker. "Clear all" SHALL sit beside the Filters heading. The
Nextcloud look SHALL be unchanged.

#### Scenario: DqZakenSorteren

- GIVEN the Cases side panel with the team filter on Woo en informatie
- THEN Team lists "[x] Woo en informatie 19", "[ ] Vergunningen 12", ..., and "Alles wissen" stands beside "Filters"

#### Scenario: Team, Status and Zaaktype as the server declares them

- GIVEN the server declares Team a single choice and Status and Zaaktype references, each with facet buckets
- THEN all three draw as rows ("Woo-verzoek 9"), and ticking "Vergunningen" under Team emits only "Vergunningen"

### Requirement: The board look's side panel search is named by the list's search hint

CnIndexPage SHALL hand the index sidebar the list's search placeholder unless `sidebar.search` sets one. In the board
look the sidebar's search field SHALL be named by that placeholder and SHALL carry a magnifier icon. The Nextcloud look
SHALL keep the "Search" label.

#### Scenario: DqZakenSorteren

- GIVEN the Cases cards with the side panel open
- THEN the Zoeken tab's field shows a magnifier and "Zoek op zaak, nummer of verzoeker"

### Requirement: The board look writes the current order as the board does

In the board look the line under the sort direction SHALL read "Now: by {order}." with the field's label in lower case,
followed by "You save the order along with a view." The Nextcloud look SHALL keep "Current order: {order}".

#### Scenario: DqZakenSorteren

- GIVEN the Cases cards sorted by deadline, ascending, with the side panel open in Dutch
- THEN the line reads "Nu: op termijn, oplopend. De sortering bewaart u mee in een weergave."
