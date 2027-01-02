## Why

A coverage page such as Learniq's curriculum coverage shows goals grouped under domains against year labels, read from the app's own endpoint. The `data-matrix` widget only reads registers and saves cells, so that page stays a hand-written view.

## What changes

- The `data-matrix` widget takes `source: { url, params? }`: an endpoint that returns rows (with an optional `group`), columns and cells.
- `CnDataMatrix` takes `groupKey` and draws a heading row before the first row of each group.

Tracking issue: ConductionNL/nextcloud-vue#3969.
