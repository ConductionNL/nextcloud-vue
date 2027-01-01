# Calendar endpoint range

## Why

Six pages in decidiq, learniq, planninq and shillinq still hand-build a calendar. The index page's calendar view already reads only the visible month from an OpenRegister object source (see "The calendar fetches only the visible month" in `openspec/specs/index-page/spec.md`). It cannot yet read an app endpoint that takes a `start` and `end`, show a week as a time grid, or fold events of one group into a single chip.

Story: ConductionNL/nextcloud-vue#3772.

## What changes

- An endpoint source (`collectionUrl`) in calendar mode is read with `start` and `end` query parameters for the visible range, and read again when the range moves. An object source keeps its `[gte]` and `[lte]` conditions.
- `calendar.view: "week"` renders the visible week as a time grid through `CnWeekGrid`, with availability blocks when the answer carries them.
- `calendar.groupBy` folds the events of one day that share a value into one chip with a count.
- Clicking an event opens its record when the page has a detail route (already true for the month view; kept for the week view).
- The manifest schemas, `validateManifest`, the manifest types and `docs/components/cn-index-page.md` accept and describe the new keys.

## What does not change

- The month view's fetch for object sources.
- Calendar mode never writes: nothing here reschedules a record.
