---
status: reviewed
---

# app-manifest

## Purpose

How useAppManifest remembers a manifest's validation verdict per app, so the same manifest is not validated again on the next load.

## Requirements

### Requirement: A failing manifest verdict is remembered like a passing one

`useAppManifest` SHALL remember a failed validation of a resolved manifest per
app, keyed by the same fingerprint as a remembered pass (the resolved manifest
and the library build), together with up to 50 of its error lines. When a later
load resolves to a manifest with that fingerprint, it SHALL keep the bundled
manifest, set `validationErrors` to the remembered errors and emit the same
console warning, without loading or running the validator. A remembered
verdict of either kind SHALL keep the validator chunk from loading before the
fingerprint is known. A pass SHALL drop a remembered failure, and a failure
SHALL drop a remembered pass.

#### Scenario: The same invalid manifest is not validated twice

- **GIVEN** an app whose resolved manifest failed validation on the previous load
- **WHEN** the next load resolves to the same manifest with the same library build
- **THEN** the validator is neither loaded nor called
- **AND** the bundled manifest stays published
- **AND** `validationErrors` holds the remembered errors and one warning is logged

#### Scenario: A changed manifest is checked again

- **GIVEN** an app with a remembered failure
- **WHEN** a load resolves to a different manifest (another delta, value or library build)
- **THEN** the validator runs
- **AND** a pass publishes the resolved manifest and drops the remembered failure
