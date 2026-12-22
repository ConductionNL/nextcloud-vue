---
kind: code
---

# Proposal: row-count-beside-the-list

## Summary

A table column with a `count` aggregate (portaliq's Portals list: "Pages",
`where: { portal: "@self.slug" }`) can only be asked once the list has
answered, because each row's filter needs the row. The page then waits for a
third request wave: list, then counts. Measured on the sandbox reference stack
(nginx, php-fpm 8.4, MariaDB, Redis; NC 35, portaliq main 59ccb9da, 20 Dec
2026) the Portals page loads 237 ms over the Nextcloud floor, the only one of
six portaliq pages over the 150 ms rule, and the counts wave is the cause.

## What changes

1. When a `count` aggregate's `where` links the related records to the row
   through exactly one `"@self.<path>"` key (no token in the rest),
   `CnIndexPage` starts ONE list request for it when it is created, in table
   view: `_limit=0` with a terms facet on that key. That request does not need
   the rows, so it runs beside the list request.
2. When the table loads its aggregates, it takes that answer once (within 30
   s) and reads every row's count from the bucket of its value; a value
   without a bucket counts 0.
3. The answer is used only when it is complete: every bucket is present
   (`total_count` equals the bucket count) and the buckets plus `missing` add
   up to the total. Otherwise, or when the read fails, the table asks as
   before (the batch count endpoint, else per row). Later loads (paging, a
   refresh) also ask as before.

No manifest or prop change.
