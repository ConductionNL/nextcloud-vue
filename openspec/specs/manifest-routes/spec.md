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
