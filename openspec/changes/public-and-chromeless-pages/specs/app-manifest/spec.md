# app-manifest delta: public and chromeless pages

## ADDED Requirements

### Requirement: A page MAY declare public, chrome and guard

The v1 and v2 manifest schemas and `validateManifest` SHALL accept, on a page, `public` (boolean), `chrome` (`"app"` or `"none"`) and `guard` (boolean), and SHALL refuse any other value for them.

#### Scenario: The keys are accepted

- **GIVEN** a page with `"public": true, "chrome": "none", "guard": true`
- **WHEN** the manifest is validated
- **THEN** it is valid

#### Scenario: A wrong value is refused

- **GIVEN** a page with `"chrome": "kiosk"`
- **WHEN** the manifest is validated
- **THEN** it is invalid and the error names `chrome`
