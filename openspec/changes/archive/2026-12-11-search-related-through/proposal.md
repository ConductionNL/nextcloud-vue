# Proposal: search-related-through

## Why

dossiq#6606 (board DqZoekresultaten): a case document is a result "of kind Document, with its case under Linked", opened on its case. The Documents kind searched Nextcloud's own files, which never returns a case file (it lives in OpenRegister's folder, owned by OpenRegister). The document's record (`informatieobject`) is found by OpenRegister's search, but it holds no case reference: the case is on the join row (`zaakinformatieobject`), so `subtitleResolve` (a field on the result) cannot name it.

## What changes

- A search kind may set `relatedThrough` (`{ schema, field, target, targetSchema, register?, as }`): for each result the join row in `schema` whose `field` is the result's id names the owner in `target`; the owner is read from `targetSchema` as the reader and handed to the linked, subtitle and href templates as `{as}`.
- A result without a join row, or whose owner the reader may not read, keeps no link and no href, and its subtitle falls back to `subtitleField`.
