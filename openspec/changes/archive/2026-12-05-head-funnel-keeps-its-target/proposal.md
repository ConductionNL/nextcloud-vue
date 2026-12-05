---
kind: code
---

# Proposal: head-funnel-keeps-its-target

## Summary

In the default table look, a narrow column (a declared `width`, such as 80px) gives its sort label the whole cell, so the
24px filter funnel beside it runs past the cell edge. The next head cell covers 2px of it and axe reports `target-size`
(serious, WCAG 2.2 2.5.8): "partially obscured (22px by 24px)". OpenCatalogi's officer accessibility check fails on
`/woo` ("Deck Available") and `/themes` ("Archive hotspot", "Archive hotspot since"). The board look already keeps the
funnel's room (`look-board-index.css`, board-head-label-beside-funnel); the default look did not.

## Scope

- `src/css/table.css`: outside the fit layout, a sort label or plain label followed by a funnel is at most the cell less
  the funnel's 26px, so the funnel stays inside its own cell. The fit layout sizes non-growing columns to their content and
  keeps its own rule.
