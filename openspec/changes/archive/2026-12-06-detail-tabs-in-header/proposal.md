# A detail page can draw its tab strip in the header

## Why

kvk/DqCompany draws the company's tab strip (Overzicht, Vestigingen 1, Functionarissen 2, ...) as the last row of the header card: under a hairline, across the card's full width, above both the body and the side column. CnDetailPage places a `tabs` widget's strip in the body grid, beside the side column, so the company page showed the tabs as a separate folder strip under the header (done-thematiq, state queue 4 Dec 02:20:30Z, the last open item of thematiq kvk-detail-header-card task 3).

## What changes

- CnDetailPage `tabsInHeader` (manifest `config.tabsInHeader`, schema 2.226.0): the first `tabs` widget on the page hands its strip to the page (provided channel `cnDetailHeaderTabs`), and the page draws it at the foot of the header as text tabs with a line under the open one and their counts. A click, or the arrow keys, Home and End, open the tab in the widget, which keeps its panels, its open tab, `tabInAddress` and the side column's per-tab cards. The widget hides its own strip while the page draws it. Every tab is drawn in the header strip (including `overflow` ones); the widget's Actions menu beside the strip is not drawn.
- A header card with the strip drops its bottom padding and the strip reaches the card's sides (`--cn-detail-header-tabs-inset`, 24px in a `headerCard`); colours `--cn-detail-header-tab-line`, `--cn-detail-header-tab-active-color`, `--cn-detail-header-tabs-rule`.
- Off by default; without a `tabs` widget nothing changes.
