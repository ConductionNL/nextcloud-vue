# stat-widget Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [withheld-count-settles-the-tile](../../)

## ADDED Requirements

### Requirement: A count the batch withholds is not asked again

When OpenRegister's batch count endpoint answers a count with `count: null` (the register or schema is unknown or not
readable for the reader), the widget SHALL settle that count as a failed read at once and SHALL NOT send its own
aggregation or list request for it. A count that is alone, a result without a `count` and every count of a failed
batch SHALL still be read the widget's own way.

#### Scenario: A board tile on an app that is not installed

- GIVEN two count tiles on `dossiq/case` and no dossiq register on the server
- WHEN the board loads
- THEN their counts go out in one `POST /apps/openregister/api/objects/counts`, which answers `count: null` for both
- AND no tile sends an `aggregations/dossiq/case/value` or `objects/dossiq/case` request
- AND each tile shows its error state, not a zero

#### Scenario: The batch endpoint fails

- GIVEN the batch request answers 404 or a short result list
- THEN every tile reads its count with its own request, as before
