# Proposal: visible-when-reads-shared-in-flight

## Why

A detail page evaluates three kinds of `visibleWhen` condition at the same moment, each on its own: `CnDetailPage.refreshWidgetConditions` for the grid widgets, `CnTabsWidget.refreshStackConditions` for the tab stacks and `CnActionButtons.evaluateVisibility` for the header actions. When conditions name the same endpoint or source, each evaluator fetches it.

A live waterfall of the dossiq case page shows the cost: `case-types/{id}/terms` three times and `cases/{id}/completeness` twice per open (PERF-HANDOFF, lever (a)). The measurement was re-done 28 Nov 2026 on a sandbox with NC 34 + MariaDB, OpenRegister main and dossiq development. Only `CnActionButtons` passes a per-record memo (`remote-conditions-read-once-per-record`). The other two fetch fresh every time.

## What changes

- `rememberedRead` in `src/utils/visibleWhen.js` shares a GET of the same url while it is still running. When the read settles, the url is forgotten, so a later evaluation asks again and no answer goes stale.
- The per-record memo of `CnActionButtons` is unchanged and now also joins a read that another evaluator started.

## Rollback

Revert the commit: every evaluation fetches on its own again.
