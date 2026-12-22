# Proposal: board-tabs-fit-the-width

## Why

Ruben's review of the KVK movie (3 Dec 2026, item 4): pipelinq's organisation page draws nine tabs (Overzicht,
Vestigingen, Functionarissen, UBO's, Zaken, Contactmomenten, Contactpersonen, Bestanden, Historie). In the board look
the folder-tab strip wraps, so on a laptop-wide page those tabs fall onto two rows. design-system#1344 (board Tabs,
section "Tabs that do not fit go under More"; board kvk-PqCompany) draws the answer.

## What changes

- In the board look a `line` CnTabs strip keeps one row, measured on mount and resize: it never wraps, scrolls or clips.
- The tabs that do not fit are hidden under a last tab, "More" (nl "Meer"): a real tab in the tablist with
  `aria-haspopup="menu"` and a 16px chevron after its label. Its menu, left-aligned under it, lists the hidden sections
  in order, label first and count at the right.
- Picking a section opens it; the last tab takes its label and count, open (white and bold), and keeps its chevron. When
  another tab opens, the last tab keeps that name, closed, so the section stays one click away. It reads "More" again only
  on a fresh page. The visible tabs never move: the last tab is given room for its widest possible label.
- No last tab when every tab fits. CnTabs gains `fitWidth` (default `true`); `false` keeps the wrap. Outside the board
  look nothing changes.
