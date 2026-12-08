# card-open-form Specification

## Purpose

Let a card on a page open a form the way the page header does.

## Requirements

### Requirement: A card's open-form action opens its form

An `open-form` action in a detail widget's `headerActions` or `bodyActions` SHALL open the same form dialog the action would open as a page header button, with the page's object and store for its seeds (`@objectId` among them), instead of logging that `context.openForm` is missing. A caller that hands its own `openForm` in the dispatch context SHALL keep it (dossiq#5374).

#### Scenario: Add a party on a case

- **GIVEN** a case page whose Case parties card offers "Add a party" as an `open-form` body action
- **WHEN** the handler clicks it
- **THEN** the Add a party form SHALL open
