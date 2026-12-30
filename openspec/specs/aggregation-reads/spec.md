# aggregation-reads Specification

## Purpose

TBD - created by archiving change aggregation-reads-in-one-request. Update Purpose after archive.

## Requirements

### Requirement: Aggregation reads asked together go out as one request

When the instance's OpenRegister advertises `openregister.platform.aggregationBatch`,
the aggregation reads (`value`, `grouped`, `timeseries`) the library's widgets
ask in the same task SHALL go out as ONE `POST /api/objects/aggregations/batch`,
each read carrying the query string its GET would send, identical reads once,
and each caller SHALL receive the `data` its GET would have returned. A lone
read, a read whose parameters are not plain scalars, a read the batch does not
answer with a 2xx status, every read of a failed batch, and every read on an
OpenRegister without the capability SHALL be sent as its own GET, as before.

#### Scenario: a dashboard's tiles and charts load together
- **GIVEN** an OpenRegister that advertises the batch
- **WHEN** three stat tiles and two timeseries charts read their aggregations in the same task
- **THEN** one batch request SHALL carry the five reads and no aggregation GET SHALL be sent
- @e2e exclude {covered by tests/utils/batchedAggregation.spec.js and the live request count}

#### Scenario: an older OpenRegister
- **GIVEN** an OpenRegister whose capability does not name the batch
- **WHEN** the same widgets load
- **THEN** each read SHALL be its own GET
- @e2e exclude {covered by tests/utils/batchedAggregation.spec.js}
