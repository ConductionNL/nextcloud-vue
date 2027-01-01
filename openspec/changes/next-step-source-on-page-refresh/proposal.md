## Why

A "what now" stage can read its checklist from a `source` endpoint, and that source is read
again only for another record, another stage or after the record is saved. Some answers change
while the record does not. In decidiq a member answers a written round on the decision page: the
vote is stored on the round, the decision itself is untouched, so the card keeps "Answer the
written round" open until the page is loaded again (decidiq#3706).

## What Changes

- `CnDetailPage` reads its next-step `source` again when `cn:page:refresh` reaches it, and hands
  that read to the payload's `waitUntil`, next to the pill counts and the record it already reads.
- `CnNextStepWidget` subscribes to `cn:page:refresh` and reads its `source` again the same way.

An app whose widget changes what a next-step source answers emits `cn:page:refresh` after its save.

## Impact

- Additive: one more read on a page refresh, only for a card that declares a `source`. Patch or
  minor version.
- Consumers: decidiq's written-resolution widget emits the refresh after an answer.
