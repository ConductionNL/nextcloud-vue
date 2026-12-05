# Proposal: record-primary-beside-the-next-step-card

## Why

`primaryActionFrom` (detail-header-row-from-record) lets a record name its primary act: a dossiq
complaint names Record finding, a grant names Adopt. CnDetailPage then makes that act the stage's
primary button, and with a "what now" card on the page that button moves into the card. The stage's
own action (Next step) is gone from the card and the header has no primary at all.

The boards draw both: DqKlachten has Oordeel vastleggen as the last button of the header row and
Volgende stap in the Wat nu? card; DqSubsidie has Vaststellen and Volgende stap; DqAanbesteding has
Gunningsbesluit vastleggen and Volgende stap. Measured with compdiff on dossiq development
(30 Nov 2026): the header region has none of the four buttons the boards draw there, and the card
shows the record's act instead of Next step.

## What Changes

- While a "what now" card shows, the record's primary act (from `primaryActionFrom`, while its own
  `visibleWhen` shows it) is a primary button at the end of the header row, after Edit and the
  buildiq square; the card keeps the stage's own primary action.
- Without a card nothing changes: the record's act is the page's one primary button, as before.
- The act is drawn once: not as a quick action and not in the Actions menu, and not in the header
  when the stage names the same act.

## Impact

- `CnDetailPage` (`stagePrimary`, `recordPrimaryShown`, `headerRecordPrimaryEntry`,
  `pinnedQuickActions`, `headerMenuEntries`, `onRecordPrimaryClick`).
- Only pages that set `primaryActionFrom` and a next-step card change; every other page renders as
  before.
