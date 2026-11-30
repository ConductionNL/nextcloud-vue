---
kind: code
depends_on: []
chain: []
---

# Proposal: filter-widget-reflows

## Why

pipelinq's WCAG-EM audit (pipelinq issue 4426, WCAG 2.1 criterion 1.4.10 Reflow) found pages that scroll sideways at
320 CSS px. On pipelinq's My work page the remaining cause is `CnWorkspaceFilterWidget`:

- the phone rule that lets an inline select shrink (`min-width: 0`) tied on specificity with NcSelect's own
  `.nc-select.v-select.select { min-width: 260px }`, which loads later and won, so each select ran about 56px past
  the edge;
- the chips row kept `min-width: auto`, so it grew to its pill group's full width (390px in a 264px card) and the
  phone pill group could not scroll inside it.

## What changes

Below 640px the inline select's rule outranks NcSelect's minimum, and the chips row may be narrower than its pills,
so the pill group scrolls inside it as designed.
