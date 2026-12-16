# Design
One rule after the base `.cn-widget-wrapper__header-left`:
`.cn-widget-wrapper--single-row > .cn-widget-wrapper__header > .cn-widget-wrapper__header-left { flex-grow: var(--cn-widget-single-row-title-grow, 1) }`.
The header is `display: contents` in single-row mode, so the title group is a row item and its grow factor decides
where the free space goes. A CSS variable, not a prop: it is a look decision a placement sets through its style config.
