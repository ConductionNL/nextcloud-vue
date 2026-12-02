# Design

Only the renderer's clamp changes. The grid already uses `repeat(var(--cn-links-widget-cols), 1fr)`, and the narrow
viewport rule still collapses to one column. Values 7 and 8 were clamped to 6 before; no consumer stores them today,
so no layout changes. The form is not touched, so no new translatable string is needed.
