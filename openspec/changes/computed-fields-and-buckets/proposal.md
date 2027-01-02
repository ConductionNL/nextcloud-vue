# Computed fields, group-by buckets and inline create

## Why

Twelve custom pages in pipelinq, planninq, stackiq, shillinq and hermiq compute values, sort rows into date buckets or reorder rows by hand. These are generic needs, so they belong in the manifest renderer, and the pages become manifest config (nextcloud-vue#3782).

## What changes

- A detail-card field or index column can declare `compute`: a duration between two dates, a sum or count over a related list, a label map, a formula over named fields, or a severity band. The value is shown with the field's formatter.
- Quick filters can narrow on a computed column.
- An index can group rows into `groupBy` buckets (for example Overdue, This week, Later on a date field), with `inlineEdit` fields changeable in the row.
- A shared row order saved on the records is not added here: `rankField` (change `index-rank-field`) already does it, so the pages that reorder rows by hand use that.
- The related-records widget accepts `inlineCreate`, which creates a record linked to the page record without leaving the page.

## Impact

Manifest schemas (v1 and v2), the validator, the types, `CnDetailGrid`, `CnCellRenderer`, the index page and `CnRelatedObjectsWidget`. Existing manifests are unaffected: every key is optional.
