# manifest-routes Specification

## Purpose

TBD - created by archiving change held-navigation-retries-once. Update Purpose after archive.

## Requirements

### Requirement: A held navigation is sent to its late page once

`holdUnmatchedNavigation()` SHALL send a held navigation to the late page it asked for at most once. When another
navigation guard turns that pass away, the navigation SHALL end where that guard sends it, whether that guard is
registered before or after the hold. A later navigation to the same address SHALL be judged afresh.

#### Scenario: An admin-only late page for a reader who is not an administrator
- **GIVEN** a page added after boot with `permission: admin` and a permission guard that sends others to `/`
- **WHEN** a reader who is not an administrator hard-loads its address
- **THEN** the reader lands on `/` once, and the tab does not loop

#### Scenario: The added page opens for one who may
- **GIVEN** the same page
- **WHEN** an administrator hard-loads its address
- **THEN** the page opens

### Requirement: A page added to the manifest after boot gets a route

`syncManifestRoutes(router, manifest, options)` SHALL add to the router the records `buildManifestRoutes(manifest, options)` builds whose name the router does not have, and SHALL return their names. A record whose name the router already has SHALL be left alone, so a second call with the same manifest SHALL add nothing. Routes of pages no longer in the manifest SHALL be kept.

#### Scenario: An administrator adds a page in buildiq

- **GIVEN** a router built from the bundled pages Dashboard and Cases
- **WHEN** the saved edits add a page CompanyQueue at `/company-queue` and the app calls `syncManifestRoutes` with the edited manifest
- **THEN** `/company-queue` resolves to CompanyQueue, with the same component and `decorate` meta as a bundled page

### Requirement: A deep link to a late page waits for it

`holdUnmatchedNavigation(router, ready)` SHALL hold a navigation that matched only a catch-all route (directly or through its redirect) until `ready` settles, and SHALL then send it to the address it asked for when that address now resolves to a page, and let the catch-all stand otherwise. A navigation that matches a page SHALL not be held. A rejected `ready` SHALL count as settled. Once `ready` has settled the guard SHALL keep applying the same check without waiting, so an address that gains a page later opens it.

#### Scenario: A hard load of an added page

- **GIVEN** a router whose catch-all redirects to `/`, and saved edits that add `/company-queue` but have not loaded yet
- **WHEN** the browser opens `/company-queue` and the edits load
- **THEN** the page CompanyQueue opens, not the dashboard

#### Scenario: An address no page has

- **WHEN** the browser opens `/nowhere` and the edits load without such a page
- **THEN** the catch-all sends it to `/`
