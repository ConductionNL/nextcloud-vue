# Chart bucket relative window

## Why

A forecast chart ("invoiced plus weighted pipeline for the coming months") looks ahead from today. The dashboard date chip only offers past presets and fixed dates, and `bucket.staticRange` is a fixed date pair, so the chart cannot show "the next six months" on any day it is opened.

## What changes

`dataSource.bucket.relativeRange: { unit?, offset?, count }` fixes the window to `count` calendar periods of `unit` (day, week, month, quarter, year; default month), the first one `offset` periods from the current one. It wins over the date chip and `staticRange`. One generic option on the chart widget; no app-specific code.

Story: ConductionNL/nextcloud-vue#3697.
