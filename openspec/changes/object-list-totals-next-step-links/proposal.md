---
kind: code
---

# Proposal: object-list-totals-next-step-links

## Summary

The Conduction dashboard's Mijn leads card (board conduction/LpToday) draws four things an object list cannot yet: a footer line "Open: € 58.700 · gewogen € 24.300" beside the "Alle leads" link, a next-step column per lead ("Offerte versturen · ma 15 dec"), rows that open the lead in pipelinq while the card sits in launchpad, and a header link "Pijplijn Uitbreidingen" that opens one pipeline by query parameter. All four are generic: no lead, pipeline or task is named in code.

## What changes

- `content.footerSum`: the sum of a number field over every row of the list, and with `weight` a weighted sum, where the weight is read off the row or off a related record the list inlined (`extend`), matched on row fields (`pipeline.stages` by `stage`). Money in the reader's language, optionally rounded.
- A column with `nextStep`: per row the earliest open related record (`register`, `schema`, `foreignKey`, `filter`, `titleField`, `dateField`, `fallbackField`), read for all rows in one request.
- `content.rowLink: { app, path }`: a row opens a page of another app, `{field}` tokens filled from the row.
- A header link with `href` carries its `query` as query parameters.

## Impact

`CnObjectListWidget.vue`, new `utils/listFooterSum.js`, `utils/nextStepColumns.js`, `utils/rowAppLink.js`, `utils/contentHeaderLink.js` (`hrefWithQuery`). No change for a list without the new keys. Consumer: launchpad template `conduction`.
