# index-page (delta)

## ADDED Requirements

### Requirement: An index page can narrow its list with a segment switch beside the quick filters

An index page MAY declare `segmentFilters`, a list of `{ label, filter, default? }`. It MUST then draw them as a
segmented button group with one pressed entry and MUST merge the pressed entry's filter into every fetch together with
the active quick-filter tab. A page that does not declare `segmentFilters` MUST render and fetch as before.

#### Scenario: Mijn zaken and Open narrow together

- GIVEN a case list with quick filters Open and Alles and segment filters Mijn zaken (`assignee: @me`) and Alles
- WHEN Inês opens it
- THEN Mijn zaken is pressed and Open is the active tab
- AND the list holds Inês's open cases and the Open tab counts them

#### Scenario: Switching the segment keeps the tab

- GIVEN Mijn zaken is pressed and Afgerond is the active tab
- WHEN Inês presses Alles
- THEN the list holds every completed case and Afgerond stays the active tab
- AND the route query carries the pressed entry, so a reload keeps it

#### Scenario: A page without segment filters is unchanged

- GIVEN a page that declares no `segmentFilters`
- THEN no segmented group renders and the fetch carries no segment filter
