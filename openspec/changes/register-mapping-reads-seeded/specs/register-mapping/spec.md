# register-mapping

## ADDED Requirements

### Requirement: The mapping's reads take a page's seed

`CnRegisterMapping` SHALL read `/apps/openregister/api/registers`, `/apps/openregister/api/registers/{id}/schemas`
and its `?_extend[]=schemas` fallback through `sharedSettingsRead`. A path the page seeded with `seedSettingsReads`
SHALL be answered from the seed without a request. Without a seed the component SHALL send the same requests as
before, fall back on a 404 of the schemas route, and report a refused register read with the same message.

#### Scenario: A page seeded both reads

- **WHEN** a page seeds the register list and the mapped register's schemas, then mounts the mapping
- **THEN** no request is sent for either, and the register and schema selects fill from the seeded bodies

#### Scenario: No seed

- **WHEN** the mapping mounts without a seed
- **THEN** it sends the register and schema GETs and fills from their answers
