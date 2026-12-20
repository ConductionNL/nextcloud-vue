# Proposal: retention-expected-per-field

## Why

dossiq#5377: on an open Woo case the Archiving card says "Depends on the result" for the appraisal, although all four result types say `vernietigen`, and leaves the selection list rule out. `expectedOutcome()` judged appraisal and period together, so one differing period threw away the appraisal they share, and a differing selection list row was dropped instead of said. Board DqZaakArchivering draws the same Woo case as Waardering "Vernietigen", Bewaartermijn "Hangt af van het resultaat", Selectielijstregel "Hangt af van het resultaat". dossiq's config already names a `selectionListLookup`, which the widget did not read.

## What changes

- Appraisal, retention period and selection list rule are each judged on their own: a shared value shows, a differing field reads "Depends on the result".
- The selection list rule is always shown on an open record when the rules name one: resolved through `expected.selectionListLookup` when they agree, "Depends on the result" when they differ, the stored row when the lookup fails.
- The e-Depot transfer follows the expected appraisal whenever the appraisal is shared, whatever the period does.

## Impact

`CnRetentionWidget` only; no new strings. A host that already configures `expected` gets more facts, never fewer.
