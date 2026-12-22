# index-search-refusal Specification

## Purpose

A search the server could not read says so where it was typed, on every index page.

## Requirements

### Requirement: A refused search is said where it was typed

When a self-fetch fails with a 400, a search term is set, and the error carries a position (the body's `position`, or "at position N" in its message), CnIndexPage SHALL show, instead of its generic error state: that the search could not be read from character N, the term with that character marked, the server's reason, and `searchRefusalHint` (or the library's explanation of AND, OR, NOT and quotes). Any other failure SHALL keep the generic error state. `parseResponseError` SHALL carry a 400 body's `position`.

#### Scenario: An unclosed bracket

- **GIVEN** the Cases page in self-fetch mode
- **WHEN** the reader searches `verzoek (2026` and OpenRegister answers 400 "Unclosed bracket at position 9."
- **THEN** the page says the search could not be read from character 9, marks the `(`, and shows the reason and what to do

#### Scenario: A plain failure

- **GIVEN** a 400 without a position
- **THEN** the page shows the generic error state

### Requirement: A refused search can keep the rows and say so under the search field

CnIndexPage SHALL take `searchRefusal` (`config.searchRefusal`, `{ title?, after? }`). While it is set and a self-fetch search is refused (400 with a position, as `readSearchRefusal` reads it), the page SHALL keep the rows and pagination it had and draw, first among its notices above the list, an alert (`variant: error`, `role: alert`) titled `title` with `{position}` (default "Search term not understood at position {position}:") whose text is the server's message followed by `after` (default "The list is not filtered; adjust the term."). Without `searchRefusal` the refusal SHALL replace the rows as before.

#### Scenario: The rows stay and the alert names the position

- **GIVEN** an index page with `config.searchRefusal` set and a list showing rows
- **WHEN** a search is refused with 400 and a position
- **THEN** the rows and pagination stay as they were
- **AND** an error alert above the list reads the title with the position, the server's message and the `after` text

#### Scenario: Without searchRefusal the refusal replaces the rows

- **GIVEN** an index page without `config.searchRefusal`
- **WHEN** a search is refused with 400 and a position
- **THEN** the refusal replaces the rows as before

### Requirement: The search page says a refused term under its field

When a `sources` search of CnSearchPage is refused for its grammar (400 with a position), the page SHALL keep that source's previous results and draw the same alert under the search field, with its `searchRefusal` words when given. A search that is not refused SHALL clear the alert.

#### Scenario: A refused term keeps the previous results

- **GIVEN** a search page whose source showed results
- **WHEN** the next search of that source is refused for its grammar with 400 and a position
- **THEN** the source keeps its previous results and the alert shows under the search field

#### Scenario: A search that is not refused clears the alert

- **GIVEN** a search page showing the refusal alert
- **WHEN** the next search is not refused
- **THEN** the alert is gone
