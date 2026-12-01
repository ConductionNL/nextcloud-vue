# Proposal: index-page-keeps-its-place-on-back

## Summary

An index page whose row opens its record as a page of its own comes back, on Back, where the reader left it.

## Why

dossiq live e2e (29 Nov 2026, case-page-and-list-as-a-place REQ-CPL-01): the boards draw no split pane (dossiq round 6), so a case opens as its own page and the list unmounts. On Back the Cases list was at the top again (1542 px -> 0, Queue 2678 px -> 0): the page scrolls in an app-shell element, which the router's scroll restoration never sees.

## What changes

- `src/components/CnIndexPage/listScrollMemory.js`: finds the element that scrolls the page, keeps its offset per address in sessionStorage, restores it once the rows are tall enough, and gives way when the reader scrolls first.
- CnIndexPage keeps the offset when it unmounts and restores it when it mounts by a history step (Back or forward; `history.state.forward` set by Vue Router), never on a fresh visit.
