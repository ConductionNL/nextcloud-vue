---
kind: code
---

# Proposal: dashboard-cells-keep-their-height

## Summary

The dossiq Dashboard moved under the reader while it loaded: a cumulative layout shift of 0.63-0.94 per warm load on the sandbox reference stack (Google's "poor" threshold is 0.25), and the page's first useful content waited for the movement to stop. Three causes, three fixes:

- **The cards slid in from the corner.** CnDashboardGrid built GridStack with `animate: true`, so the transition was already on when GridStack wrote each card's place. Every card was drawn at the grid's top-left corner first and slid ~800px to its place over 300ms (two layout shifts of ~0.4 each). The grid is now built with the animation off and turns it on two frames later; a drag or a card that grows later still animates.
- **Size-to-content cards grew in steps.** A size-to-content card is measured on its loading state first and grows as its data arrives, 2-4 times per card, pushing the cards under it down each time. With `heightMemoryKey` set, CnDashboardGrid remembers each size-to-content cell's settled height in the browser (localStorage, per user, page and grid; only for the same row split and viewport width) and starts the cell at that height on the next visit, held there as its minimum while the widgets load. The hold ends once no held cell's content changed for 500ms and no loading indicator shows inside one, or 4s after the grid was built; the cells are then sized to their content (a card whose content is now shorter shrinks once). CnDashboardPage sets the key for its grid sections outside edit mode.
- **The KPI tiles grew when their number arrived.** A loading CnStatWidget showed a 22px spinner and no caption line; loaded, it shows the number at its line height and the caption under it (dossiq: 104px -> 140px, moving the whole grid down 36px). The spinner now sits in a box of the number's line height, and an invisible line holds the place of a stacked caption and of the note while loading.

## Scope

- `src/components/CnDashboardGrid/CnDashboardGrid.vue`: `heightMemoryKey` prop, `readHeldRows` / `writeHeights`, `startRows`, `heldMinRows`, `scheduleHeldRelease`, `releaseHeldRows`, `saveHeights`, `animateOnceDrawn`.
- `src/components/CnDashboardPage/CnDashboardPage.vue`: `gridHeightMemoryKey(section)`.
- `src/components/CnStatWidget/CnStatWidget.vue`: the loading box and placeholder lines.
- No schema change and no manifest change. A first visit (nothing remembered) draws as before, minus the slide-in.
