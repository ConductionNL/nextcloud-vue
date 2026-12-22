# Proposal: intl-formatters-reused

## Why

dossiq list pages (perf lane, 4 Dec 2026, sandbox reference stack, admin, dossiq demo seed): the library builds a new
`Intl.DateTimeFormat` for every date it writes: per date cell (`formatBoardDate`, CnCellRenderer `absoluteDateLabel`),
per due text (`dueText`) and per saved-view summary range (`rangeChipText`). Building one costs ~80 µs in Chromium,
formatting with a built one under 1 µs. Cases builds 42 per warm load, Tasks 33, all with a handful of distinct
locale/option pairs.

## What changes

`src/utils/intlCache.js` keeps one formatter per constructor, locale and options (at most 100, oldest dropped first):
`dateTimeFormat`, `relativeTimeFormat`, `listFormat`. The date utilities (`boardDate`, `dueText`, `filterRangeLabel`,
`dateDisplay`, `builtInFormatters`) and `CnCellRenderer` use them in place of `new Intl.*`. Formatters are immutable, so
the text is unchanged; an unknown locale still throws where the constructor threw, and those callers' fallbacks run as
before.
