# A condition that only counts shares the page's counts

## Why

portaliq's admin Dashboard (live-portaliq-1, sandbox reference stack, 8 Dec 2026) asks the pending access requests three times per load: the menu badge and the KPI tile through the counts batch, and the 'Vandaag eerst' banner's `visibleWhen.source` with its own `GET objects/portaliq/portalAccessRequest?state=pending&_limit=1`. Every admin page fires ~16 requests at once on a 4-core box, so each one queues the page's own list read (first useful content ~1 s on Articles, Accounts, Submissions). The lever is fewer requests at boot.

## What changes

- A `visibleWhen` `source` condition that only reads the total (no `field`, or `@total`) and whose caller does not want the row asks its count through the shared counts batch (`batchedListCount`): it joins a count of the same list already on its way, or the batch of the same task. Alone, it reads its list as before.
- Any `source` condition read (row or count) registers its list read as a count on its way, so a tile or badge counting the same list while it runs takes its total instead of a request of its own.
- A filter with a top-level `null` keeps its own read (the list read drops it; the batch would read it as "no value").
- CnDashboardPage and CnBannerWidget ask for the condition's row only when the banner names its subject (`{subject.<field>}` / `@subject.<field>`).

## Impact

src/utils/visibleWhen.js (`namesConditionSubject` exported from the module, not the barrel), CnDashboardPage, CnBannerWidget. No prop, event or slot changes. No server change.
