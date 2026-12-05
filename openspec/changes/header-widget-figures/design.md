# Design: header-widget-figures

- Reuse, not a new tile: each figure is a `CnStatWidget` with the entry as its `content`, so sources, filters, `@me` tokens, links, `valueColor`, `variantWhen` and `hideWhenUnavailable` work as on a stat widget. `layout` defaults to `stacked`; an entry may name another.
- Layout: the band becomes a wrapping flex row (greeting `flex: 1 1 320px`, figures `flex: 0 0 auto`, `align-items: flex-end`), as `views` already does.
- Look: white tile (`--color-main-background`), 1px `--color-border`, radius `--border-radius-large`, value 28px, caption 13px `--color-text-maxcontrast`; every size is a `--cn-header-figure-*` variable so a token set restyles it without code.
- The widget form edits each stored figure's caption and label (translatable); adding a figure or its source is done in the stored content (manifests, seeds).
