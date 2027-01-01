# Form page lines field

## Why
A create form with a list of rows, such as the signer chain of a signing request (filinq `/signing/new`, ConductionNL/filinq#3437) or the lines of an order, is a hand-written view today, because `CnFormPage` has no field that repeats. ConductionNL/nextcloud-vue#3769 named the repeater but its PR built other field logic.

## What changes
- A form page field may be `type: "lines"` with its own `fields` (the sub-fields of one row), `minItems` (default 1), `maxItems` and `addLabel`.
- `CnFormPage` opens such a field with `minItems` empty rows, an Add button below the rows and a Remove button per row that is disabled while `minItems` rows are left; Add is disabled at `maxItems`.
- The value is an array of objects, one per row, in the order shown, and is sent as such on submit.
- Each row's sub-fields are validated like top-level fields; a failing cell blocks submit, shows its error on that row, and the field names the first failing row.
- An initial value or a loaded record that holds the array fills one row per entry.
- Manifest schema 2.290.0 admits the keys, with its hash ledger entry.

## Out of scope
Reordering rows, nested `lines` inside a row, and sub-field `visibleWhen`.

Story: ConductionNL/nextcloud-vue#3951.
