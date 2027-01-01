## ADDED Requirements

### Requirement: A page choice narrows the cards of a grouped-cards widget without a new request

A grouped-cards widget SHALL, when its `itemFilter` is declared, show only the cards whose field at the
declared path equals the page choice, and SHALL show every card when the choice is empty or `all`.

#### Scenario: A filter choice shows only the matching cards
- **GIVEN** a grouped-cards widget with an `itemFilter` on `@workspace.state`, and a page choice `gap`
- **WHEN** the widget draws its cards
- **THEN** only the cards whose `state` is `gap` are shown
- **AND** no new request is made when the choice changes

#### Scenario: A picker value is a parameter of the read
- **GIVEN** a widget whose `endpointSource.params` holds `@workspace.view`
- **WHEN** the page choice of `view` changes
- **THEN** the widget reads its endpoint again with that value as a query parameter

#### Scenario: The address carries the choice
- **GIVEN** a page opened with `?view=<id>`
- **WHEN** it loads
- **THEN** the picker starts on that value and the first request carries it
