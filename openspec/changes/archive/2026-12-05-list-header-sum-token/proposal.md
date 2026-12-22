# Proposal: list-header-sum-token

## Why

Board vaartveld/LqToday draws the teacher's "Nakijken" card with the header note "31 stukken in 2 opdrachten": the
pieces still to mark, added up over her assignments, beside the number of assignments. The list's header texts could
say the total (`{total}`) and a per-value count (`{count:<field>=<value>}`), but not a sum, so learniq could not say
the 31 though `/api/today/review` already answers `toMark` per assignment.

## What changes

- `fillCountLabel` gains `{sum:<field>}`: that field added up over the loaded rows; a value that is not a number counts
  as 0. Every header text that uses the shared grammar takes it: CnRecordListWidget `headerNote`, `headerSubtitle` and
  `headerLink.label`, CnObjectListWidget `headerSubtitle` and `headerNote`.
- Docs for both widgets.

## Impact

Additive. A label without `{sum:...}` renders as before.
