# chart-widget Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [chart-reference-labels-by-key](../../)

## ADDED Requirements

### Requirement: A chart's reference group labels come from one read

A chart whose `groupBy.reference` resolves group keys to labels SHALL read the referenced objects of all its groups in
one list request: by `_ids` when the keys are object ids, and filtered on `reference.keyField` when the reference names
another key field. A key missing from an answered `keyField` read SHALL show the raw key without a further request; a
key missing from an `_ids` read, and every key of a failed list read, SHALL be read on its own as before.

#### Scenario: categories keyed on their key field
- GIVEN a chart grouped by `category` with `reference: { schema: "ticketCategory", keyField: "key", labelField: "name" }`
- WHEN the chart loads with three group keys
- THEN one `GET objects/{register}/ticketCategory?key[]=...` request is sent and no `ticketCategory/<key>` read
- AND each group shows the matching category's name, or its raw key when no category has it
