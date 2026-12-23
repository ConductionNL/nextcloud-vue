---
id: performance-budget
title: Performance budget
---

# Performance budget (`@conduction/nextcloud-vue/testing/performance`)

Hydra ADR-124 sets three limits (speed rule of 27 November 2026, which replaced the flat 300 ms page budget):

1. A main page of an app may add at most **150 ms to the Nextcloud floor** for a full page load, warm: page total ≤ floor + 150 ms. The floor is the bare Nextcloud Dashboard, measured in the same run on the same stack.
2. The page's **first useful content** (its main region painted) appears within **300 ms** of navigation.
3. Every API request answers within **100 ms**.

This helper enforces 1 and 2 in Playwright. The shared Code Quality workflow enforces 3 in Newman.

## Declare your main pages

Put them in `tests/performance/budget.json`:

```json
{
  "app": "dossiq",
  "pages": [
    { "name": "Cases", "path": "/index.php/apps/dossiq/cases" },
    { "name": "Inbox", "path": "/index.php/apps/dossiq/inbox", "ready": "[data-testid=\"inbox-list\"]" }
  ],
  "exceptions": [
    {
      "page": "Inbox",
      "budgetMs": 600,
      "reason": "The inbox waits on the mail index; the fix is in dossiq#1234.",
      "expires": "2026-12-31"
    }
  ]
}
```

- `path` is relative to the instance, so the Playwright `baseURL` applies.
- `ready` is optional. Without it the page counts as ready when its `main` landmark is visible.
- An exception names one `page` or one `request`, a `budgetMs` at target scale, a `reason` and an `expires` date. For a page, `budgetMs` replaces the 150 ms allowance over the floor (it does not change the first-content target). After that date the normal budget applies again. Hydra gate 124 fails an exception that has no reason, has expired, or runs more than 92 days ahead.

## Add the spec

```ts
// tests/e2e/performance.spec.ts
import { test } from '@playwright/test'
import { definePerformanceSpec } from '@conduction/nextcloud-vue/testing/performance'

definePerformanceSpec(test)
```

The spec creates one test per page. Before the first page, it measures the floor page once per worker: two priming loads, then `PERF_PAGE_RUNS` warm loads, median. Each page test then loads its page twice to warm the caches, loads it `PERF_PAGE_RUNS` times (default 10) and judges the medians. Two primes and ten loads is the ADR-124 method since 20 December 2026: with one prime and three loads, the loads were still warming up and read 150 to 330 ms higher than the first-paint specs on the same page, floor and runner.

| Variable | Default | Effect |
|---|---|---|
| `PERF_FLOOR_PATH` | `/index.php/apps/dashboard/` | The floor page. |
| `PERF_PAGE_RUNS` | `10` | Measured warm loads per page and floor page; the verdict is their median. |
| `PERF_FLOOR_MS` | unset | Use this floor (ms) instead of measuring one, e.g. a Dashboard measured on the same stack with every Conduction app disabled. |
| `PERF_RECHECK` | `1` | `0` judges a page on its first reading alone (see below). |

Each test reports per page: floor, total, total minus floor, and first useful content, for example `Workspace: floor 566 ms, total 790 ms, total - floor +224 ms (limit +150), first useful content 420 ms (limit 300)`.

### A page over its budget is measured twice

One over-budget reading is not a verdict (Ruben, 22 December 2026). The same launchpad code passed the Workspace budget at one commit and failed it at the next with no app change: the reading followed the runner's load, not the page. So when a page is over its limits, the spec measures the floor page and the page again, with the same primes and the same median of `PERF_PAGE_RUNS`, and the test fails only when **both** readings are over. The limits, the allowance and the floor rule do not change.

- The re-measured floor is fresh: it does not reuse, and does not replace, the floor shared by the other page tests of the run.
- A page that never became usable fails at once; there is nothing to re-measure.
- A failure names both readings, each with its own floor, for example `Over its budget on both measurements. First: Workspace: floor 452 ms, total ... Re-measured (floor and page again): Workspace (/index.php/apps/launchpad/) showed its first useful content at ...`.
- A pass on the second reading is annotated with the first one too, and the attached JSON carries it as `firstReading`.
- The test timeout doubles to leave room for the second reading. `PERF_RECHECK=0` turns the re-measurement off.

## What "usable" means

The clock starts at navigation. It stops when all of these hold for 100 ms:

- the document has loaded, so every bundle has run;
- the ready selector is visible;
- no fetch or XHR request is in flight;
- no loading indicator (`aria-busy="true"`, `.loading-icon`, `.icon-loading`) is visible in the viewport. An indicator below the fold, such as a lazy widget that waits to mount on scroll or idle, does not hold the page up (speed rule of 27 November 2026: widgets show a loading state at once and load asynchronously).

Presence heartbeats and push channels do not count as pending. This is the page's **total**.

The page times this itself. A small recorder, installed before every document of the floor and the measured page alike, checks the conditions on the page's own clock (`performance.now()`, ms from navigation start): DOM changes are dated when they happen, the check runs once per frame, and fetch and XHR are counted where the page makes them. The test waits for the recorder's answer in one call and does not poll while the page loads. Until 13 December 2026 the test polled the page every 10 ms from Playwright, and that polling (a round trip plus a layout on the page's main thread each time) cost a heavy page about 110 ms of its own measured time (launchpad Workspace, lane WSP3). Budgets and allowances did not change with it. A page without `addInitScript` (a test double) is still measured by polling; the JSON says which with `usableSource: "page"` or `"poll"`.

## What "first useful content" means

The largest contentful paint (LCP) inside the page's ready root (its main region), in ms from navigation start: the last LCP candidate whose element sits inside the visible ready selector. When the main region holds no LCP candidate (LCP only counts text and images), the page's own LCP is used and the JSON says `firstContentSource: "page"`. Browsers without LCP (not Chromium) report none, and only the total is judged.

## Budgets per run

`PERF_PAGE_BUDGET_MS / 300` is the run's factor. The 150 ms allowance and the 300 ms first-content target are multiplied by it; the floor is not, because it is measured on the same runner.

| Run | `PERF_PAGE_BUDGET_MS` | Allowance over the floor | First useful content | `PERF_API_BUDGET_MS` |
|---|---|---|---|---|
| Local, default | 300 | 150 | 300 | 100 |
| Nightly fleet sweep | 300 | 150 | 300 | 100 |
| Pull request and push CI | 1000 | 500 | 1000 | 300 |

An exception scales with the run. An allowance exception of 600 ms becomes 2000 ms in pull-request CI.

A failing test names each limit it broke, the measured loads and the slowest requests it saw. The JSON attachment holds the full measurement, including the floor (`floor`, `overFloorMs`). If the floor page itself never becomes usable, every page test fails with that message, since no page can be judged without it.
