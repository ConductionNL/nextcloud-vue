# Proposal: body-tabs-in-the-address

## Summary

On a detail page that declares `tabInAddress`, a `tabs` widget in the body keeps its open tab in the address (`_tab`), as the object sidebar already does.

## Why

dossiq live e2e (29 Nov 2026, case-page-and-list-as-a-place "the open tab is in the address"): the case panels moved from the sidebar into a body `tabs` widget (dossiq REQ-CDV-16), and `tabInAddress` reached only the sidebar, so a case page's tab could no longer be linked, reloaded or walked back to.

## What changes

- CnDetailPage provides `cnDetailTabAddress` (`enabled`, `requested()`, `report(id, canonicalising)`, `claim()`).
- CnTabsWidget on such a page claims it, opens the tab `_tab` names (after a route hash), writes the tab the reader opens with a history step, follows `_tab` on Back and forward, and corrects `_tab` by replace when the named tab goes.
- While a body strip owns `_tab`, the sidebar gets no `requestedTab`/`onTabChange`, so the two strips never correct each other's tab out of the address.
