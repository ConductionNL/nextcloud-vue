## ADDED Requirements

### Requirement: An object list can turn its pager off
CnObjectListWidget MUST render neither the pager nor the "+N more" line when `content.pager` is `false`.

#### Scenario: a short list with more rows than its limit
- GIVEN an object list with `content.limit` 4, `content.pager` false and 5 matching objects
- WHEN it renders
- THEN it shows 4 rows, no pager and no "+1 more" line
