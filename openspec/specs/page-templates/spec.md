# page-templates Specification

## Purpose

A manifest page can instantiate a page template the library ships (`cn:` ids), with list parameters spreading into arrays, so a page shared by several apps is written once (organisation-page-template).

## Requirements

### Requirement: An instantiation may name a library template

`expandPageTemplates` SHALL resolve a `pageInstances[].templateRef` that the manifest's `pageTemplates[]` does not
declare against the templates the library ships. A manifest template with the same id SHALL win. `validateManifest`
SHALL accept a library template id as a `templateRef`.

#### Scenario: an app instantiates the organisation page without declaring it

- **GIVEN** a manifest whose `pageInstances[]` names `templateRef: "cn:organisation-detail"` and no `pageTemplates[]`
- **WHEN** the manifest is built
- **THEN** `pages[]` holds a detail page bound to the instantiation's register and schema
- @e2e exclude {build-time expansion, covered by tests/pageTemplates/organisationDetail.spec.js}

### Requirement: A list parameter spreads into an array

An array element written exactly `"{{...name}}"` SHALL be replaced by the entries of the list parameter `name`, by the
value itself when it is not a list, and by nothing when the optional parameter is absent.

#### Scenario: an app adds its own side card

- **GIVEN** the organisation template and an instantiation with `sideCards: ["company-moments"]`
- **WHEN** it expands
- **THEN** the side column lists the cases, then `company-moments`, then the contact persons and related organisations
- @e2e exclude {build-time expansion, covered by unit tests}

### Requirement: The library ships an organisation page template

The library SHALL ship `cn:organisation-detail`, a detail page over OpenRegister's `registered-organisation` profile:
key facts, establishments, officers and beneficial owners read from `establishments`, `officers` and
`beneficialOwners`, related organisations from `relatedOrganisations`, the legal status pill from `legalStatus`, and the
cases list and contact persons card the app names. The beneficial-owners card SHALL show only while `beneficialOwners`
holds an entry.

#### Scenario: the officers table reads the profile

- **GIVEN** an organisation with `officers: [{ name: "Gerrit van Dijk", role: "Bestuurder", authority: "Alleen/zelfstandig bevoegd", since: "2026-11-09" }]`
- **WHEN** its organisation page opens
- **THEN** the officers table shows a row with that name, role, authority and date
- @e2e exclude {rendered by field-list, whose table is covered by its own tests; live check in the adopting app}

#### Scenario: a reader without the right to the beneficial owners sees no card

- **GIVEN** an organisation whose `beneficialOwners` the reader's response does not carry
- **WHEN** the page opens
- **THEN** no beneficial-owners card is drawn
- @e2e exclude {visibleWhen behaviour, covered by unit tests of the expanded page}
