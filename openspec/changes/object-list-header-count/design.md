# Design

- `headerCountValue` is a computed (null when off or on error, else max(total, rows)); a watcher re-emits the header,
  and `emitHeader` treats a count like the subtitle/note so a list that only has a count still reports.
- The count chip keeps its current values as `var()` fallbacks; KvK sets on its placement:
  `--cn-widget-count-background: transparent`, `--cn-widget-count-padding: 0`, `--cn-widget-count-color:
  var(--color-text-maxcontrast)`, `--cn-widget-count-font-size: 15px`, `--cn-widget-count-font-weight: 400`.
- The bordered next action is a modifier class on the NcButton; border colour from `--color-border-dark`.
