# A secondary line can count what points at the row itself

## Why

Board DqCaseTypes draws a line under each case type: "Meegeleverd · Omgevingsvergunning · 19 lopende zaken". The open cases are the cases that point at the case type, so the line needs a count over the row itself. `secondaryRefs` could count only what points at a record the row references, and once a line read references it dropped the column's `secondaryLabels`, so "__system__" stayed "__system__" instead of "Meegeleverd".

## What changes

- A `secondaryRefs` alias with `self: true` names the row itself: its `counts` count what points at the row (`where: { caseType: '@self.id' }`), in one batched request over the visible rows (`POST /api/objects/counts`), with no read of the row.
- One `secondary` template over references reads like any other secondary line, so `secondaryLabels` name its values. A list of templates keeps the first-that-fills rule.
- A `secondaryLabels` label may hold `{n}`, the value itself, so a count reads in words: `{ "1": "One open case", "*": "{n} open cases" }`.
