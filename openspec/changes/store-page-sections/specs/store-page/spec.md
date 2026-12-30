## ADDED Requirements

### Requirement: A store page draws its other sources as sections

A store page MAY declare `sections`, each with an id, a title and an app route that lists its items. The page MUST draw every section with an id and a route as its own titled section under the registry results, read from that route, with the item fields the section maps onto a card. The search text MUST narrow the section cards too, or, for a section that declares `queryParam`, MUST be sent to its route under that name. The item paths a section lists as `meta` MUST show as chips on its cards. A card action MUST appear only for a reader the app lets install, and MUST be handed to the app as `section-select` with the section id and the item: the page never performs an install itself (ADR-080 Decision 3). A section that declares an `actionRoute` MUST also send the reader to that route, filled from the item with each value URL-encoded. A section that cannot be read MUST say so; a section declared `hideWhenEmpty` with nothing to show MUST be left out.

#### Scenario: a gallery with a GitHub section

- GIVEN a store page with the section "Apps on GitHub" over `/apps/buildiq/api/shop/github/search`
- WHEN the page loads
- THEN the section "Apps on GitHub" lists the apps that route returns, under the store results

#### Scenario: the app performs the card action

- GIVEN an administrator on that page
- WHEN they click the action of the card "Timesheets"
- THEN the page emits `section-select` with section `github` and the item, and calls no install route itself

#### Scenario: a section card leads to the app's own route

- GIVEN the section "Built-in templates" with action route `/templates/{key}/use`
- WHEN the reader clicks the action of the template with key `case-intake`
- THEN the page goes to `/templates/case-intake/use`

#### Scenario: an empty optional section

- GIVEN a section "Shared catalogue" declared `hideWhenEmpty` whose route returns no items
- WHEN the page loads
- THEN no "Shared catalogue" section is drawn
