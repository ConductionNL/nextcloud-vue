# timeline-widget Delta

## ADDED Requirements

### Requirement: A timeline can merge several schemas and load more

A timeline widget that declares `sources`, each with a schema and a date field, SHALL read the rows of every source,
whether or not the page has an object, and merge their events in date order with its other events. When any source
answered a full page, the widget SHALL offer to load more, and loading more SHALL read the next page of each such
source and add its events in order.

#### Scenario: Two schemas merged in date order

- **GIVEN** a timeline widget with several schemas and a date field per schema
- **WHEN** it renders
- **THEN** the entries are merged in date order and load more on scroll
