---
kind: code
---

# Proposal: multi-source-index-timeline

## Summary

A `type: "index"` page reads one source, and a timeline widget reads the dated events of one object. Six pages in six
apps list or time-order several record kinds, so they are hand-built: filinq EmailIngestion, integriq DeadLetters,
learniq PupilDossierTimelineView, opencatalogi Publications, planninq ProjectLog and shillinq
ExpenseSettlementClassifier (story ConductionNL/nextcloud-vue#3781, decision of 29 Dec 2026: every page becomes
manifest config over shared widgets).

## What changes

- An index page can declare `tabs`, each with its own `entitySource` (or register and schema) and its own columns.
  Switching a tab reads that tab's source; the shared row actions keep working.
- An index page can declare `sources: [{ register?, schema, label? }]`. The rows of every source are read, sorted
  together, and carry a type column and a type filter that name the source.
- A timeline widget can declare `sources: [{ register?, schema, dateField, label, titleField? }]`: rows of several
  schemas that are not tied to the page's object. Their events merge in date order with the other timeline sources,
  and a "Load more" control reads the next page of every source that still has rows.
- An index page whose `sources` come from a route parameter follows the route when it changes.

The manifest schemas, `validateManifest`, the manifest types and the component docs accept and describe the new keys.

## Reuse

`CnTabsWidget` draws tab strips, `CnTimelineWidget` already merges `fields`, `related`, `auditTrail` and `timeline`
events through `utils/timelineEvents.js`, and the `search` source already reads across schemas. The new options reuse
those: the timeline's `sources` events are built by `relatedEvents`, and their order by `sortEvents`.

## Scope

nextcloud-vue only. The six pages convert in their own stories, which this one blocks.
