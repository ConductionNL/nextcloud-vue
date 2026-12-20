---
kind: code
depends_on: []
chain: []
---

# Proposal: detail-header-reflows

## Why

pipelinq's WCAG-EM audit of 30 November 2026 (pipelinq#4426) found that at a 320 CSS px wide viewport a detail page
in the board look scrolls sideways: the record's title and breadcrumb run past the right edge. WCAG 2.1 criterion
1.4.10 Reflow (level AA) allows horizontal scrolling only for two-dimensional content such as data tables.

Below 768px the board detail header is a column with `align-items: flex-start`, so its title block and its
breadcrumb row took the width of their unwrapped text (415px for "[Demo] Bakkerij De Gouden Korst" in a 264px
header), and a crumb could not shrink.

## What changes

- Below 768px the title block and the breadcrumb row take the header column's width, so the title wraps (two lines,
  then the ellipsis it already has).
- A breadcrumb crumb longer than its row ends in an ellipsis.
- Below 512px the header buttons of a board index or store page take the row under the title. Beside the title
  they left it 0px of a 320px header, so "Leads" read "L". The actions bar's view controls wrap.
