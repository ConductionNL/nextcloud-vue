## ADDED Requirements

### Requirement: An index page collectionUrl takes values from the route

`config.collectionUrl` SHALL take `:name`, `{name}` and `@route.name`, each filled with the route parameter of that
name, URL-encoded. The page SHALL remount, and start at page 1, when the parameter changes. A route without the
parameter SHALL read nothing and show the page's empty state.

#### Scenario: A catalog's publications

- **GIVEN** `collectionUrl: "/apps/opencatalogi/api/:catalogSlug"`
- **WHEN** the page opens on `/publications/zuiddrecht`
- **THEN** the list is read from `/apps/opencatalogi/api/zuiddrecht`

#### Scenario: The parameter changes

- **GIVEN** the same page
- **WHEN** the route parameter changes
- **THEN** the list is read again from the new URL, from page 1

#### Scenario: No parameter

- **GIVEN** a route without the parameter
- **WHEN** the page renders
- **THEN** nothing is fetched and the empty state shows
