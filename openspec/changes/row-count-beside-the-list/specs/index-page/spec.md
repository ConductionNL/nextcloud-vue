# index-page Delta

## Purpose

A row-count column does not make the page wait for a request wave after the
list.

## ADDED Requirements

### Requirement: A row-count column is read beside the list

When a table column's `aggregate` has `op: "count"` and its `where` holds
exactly one `"@self.<path>"` value and no token elsewhere, `CnIndexPage` SHALL,
when created in table view, send one list request for the aggregate's schema
with `_limit=0`, the other `where` filters, and a terms facet on the linked
key. `CnDataTable` SHALL take that answer once, within 30 seconds, and SHALL
give each row the count of the bucket whose value equals the row's value, or 0
when no bucket has it. It SHALL use the answer only when `total_count` equals
the number of buckets and the bucket counts plus `missing` equal the total;
otherwise, when the request failed, or when no answer was prefetched, it SHALL
count as before.

#### Scenario: Pages per portal in one request beside the list

- **GIVEN** a column with `aggregate: { register: "portaliq", schema: "page", op: "count", where: { portal: "@self.slug" } }`
- **WHEN** the index page is created in table view
- **THEN** it sends one list request for `page` with `_limit` 0 and `_facets[portal][type]` = `terms`, before the list has answered
- **AND** when the rows arrive, each row reads the count of its slug's bucket without another request
- **AND** a portal without pages reads 0
- @e2e exclude request shaping and bucket mapping, covered by `tests/utils/rowCountBesideTheList.spec.js` (jest)

#### Scenario: An incomplete answer is not trusted

- **GIVEN** the facet answer leaves buckets out, or its buckets do not add up to the total
- **WHEN** the table loads its aggregates
- **THEN** it counts through the batch count endpoint as before
- @e2e exclude fallback, covered by `tests/utils/rowCountBesideTheList.spec.js` (jest)
