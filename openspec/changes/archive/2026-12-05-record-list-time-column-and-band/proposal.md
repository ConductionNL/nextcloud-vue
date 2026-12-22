# Proposal: record-list-time-column-and-band

## Why

Board vaartveld/LqToday "Mijn lessen vandaag" draws each lesson with its hour and then its time in columns of their
own before the title, and the teacher's next lesson on a tinted band. A `rows` record list could lead with one short
column (`leading`) and had no way to mark a row, so learniq put the time on the meta line and the next lesson looked
like every other row.

## What changes

- CnRecordListWidget `content.secondLeading`: a second short column after `leading` (100px, the text colour); with it
  the `leading` column narrows to 22px for a short number.
- CnRecordListWidget `content.bandWhen`: a condition over the row; a `rows` row where it holds stands on a tinted band
  (the primary tint, rounded, 12px past the text on both sides, no rule above it).
- Docs.

## Impact

Additive: a list without the keys draws as before.
