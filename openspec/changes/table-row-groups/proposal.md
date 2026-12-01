---
kind: code
---

# Proposal: table-row-groups

## Summary

An index page can group its rows only in a folder sidebar: the reader picks one
group at a time. An overview of definitions that come in sets (case types per
installed package, products per catalogue, tasks per phase) wants every group
on screen at once, each under a head that says what the group is. Today that
takes a second table per group, and then the column widths no longer line up.

## What changes

1. `CnDataTable` takes a `rowGroups` prop: `{ field, source?: { url, path? },
   groups?, keyField?, titleField?, descriptionField?, metaTemplate?,
   ungroupedTitle? }`.
2. The rows are sorted into sections by `field`. Each section opens with a head
   row (one cell over all columns) with the describing record's title,
   description and a meta line filled from `metaTemplate` plus `{count}`.
3. The describing records come from `groups`, or from one GET of `source.url`
   (any Nextcloud path, read at `source.path`, default `results`).
4. `CnIndexPage` forwards `rowGroups`; the v2 manifest schema allows
   `config.rowGroups`.
5. Grouping is off while `reorderable` is on.

Generic: nothing in it knows about packages or case types.
