## ADDED Requirements

### Requirement: A detail page not-found state shows the reason the endpoint answered

A detail page with `entitySource: "endpoint"` and `config.notFoundReasons` (`reasonPath`, `messages`, `default`) SHALL show,
in its not-found state, the message for the reason the endpoint's 404 answer carries at `reasonPath` (`reason` by default),
through the app's translate. A reason that is not in `messages`, or an answer with no body, SHALL show `default`; without a
`default` the library's own not-found text SHALL show. A page without `notFoundReasons` SHALL be unchanged.

#### Scenario: A reason picks its message

- **GIVEN** a detail page over an endpoint with `notFoundReasons.messages.expired`
- **WHEN** the endpoint answers 404 with `{ "reason": "expired" }`
- **THEN** the not-found state shows the `expired` message

#### Scenario: An unknown reason or no body shows the default

- **GIVEN** a detail page with `notFoundReasons.default`
- **WHEN** the endpoint answers 404 with a reason not in `messages`, or with no body
- **THEN** the not-found state shows the `default` message, else the library's own text

#### Scenario: A page without notFoundReasons is unchanged

- **GIVEN** a detail page without `notFoundReasons`
- **WHEN** the endpoint answers 404
- **THEN** the not-found state shows the library's own text
