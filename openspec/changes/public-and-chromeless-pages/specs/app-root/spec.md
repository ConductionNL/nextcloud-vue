# app-root delta: public and chromeless pages

## ADDED Requirements

### Requirement: The shell MUST draw a public or chromeless page without app chrome

When the routed manifest page declares `"public": true` or `"chrome": "none"`, `CnAppRoot` SHALL render it without the app navigation (default or `#menu` slot), the `#sidebar` slot, the auto-mounted object sidebar and the AI companion, and SHALL let it fill the viewport. Every other page of the same app keeps its chrome. No page or widget component branches on the host: the shell decides from the page declaration.

#### Scenario: A public page renders with the anonymous shell

- **GIVEN** a manifest page with `"public": true` on a route such as `/public/status/:token`
- **WHEN** a visitor without a Nextcloud session opens it
- **THEN** it renders without app navigation or user menu
- **AND** its widgets read a `#[PublicPage]` endpoint with the token

#### Scenario: A chromeless page fills the viewport

- **GIVEN** a page with `"chrome": "none"`
- **WHEN** it renders
- **THEN** it fills the viewport without app navigation, header or sidebar

#### Scenario: A guarded page holds navigation

- **GIVEN** a page with `"guard": true` that holds navigation
- **WHEN** the router tries to leave it
- **THEN** the navigation is kept away until the page releases it

#### Scenario: Public and normal pages share one shell

- **GIVEN** a public page and a normal page in one app
- **WHEN** both are routed
- **THEN** the normal page keeps its navigation and sidebar, and no component branches on the host

### Requirement: A public page MUST NOT leak its token

A public page's route token SHALL travel only as the bearer credential of its endpoint calls. It SHALL NOT be rendered, logged or put in another url.

#### Scenario: A wrong or expired token shows not-found

- **GIVEN** a public detail page with `"entitySource": "endpoint"`
- **WHEN** the token is wrong or expired
- **THEN** the shared not-found state renders and the token is never logged or put in another url

#### Scenario: A public form sends the token as bearer

- **GIVEN** a public form page with submit and accept or reject actions
- **WHEN** the visitor confirms
- **THEN** the call goes to the public endpoint with the token as bearer credential
