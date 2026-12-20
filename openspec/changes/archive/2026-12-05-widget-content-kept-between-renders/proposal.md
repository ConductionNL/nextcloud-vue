# Proposal: widget-content-kept-between-renders

## Why

dossiq My work and Dashboard (perf lane, 4 Dec 2026, sandbox reference stack, admin, dossiq demo seed, board look with
`showWidgetActions: false`): `CnDashboardPage` re-renders ~9 times while a dashboard loads (data, counts and headers
arriving). On every render `collectionContent` handed each registry widget a new `{ ...content, allowCreate: false }`
object, which also defeated the per-content memos after it (`filledContent`, `resolveWidgetContent`), and the inline
`@header` listener was a new function. A changed prop or listener re-renders the widget, so every page render re-rendered
every widget: 18 `content` builds per widget per load on My work, every one a new object.

## What changes

- The board look's `allowCreate: false` copy is kept per content object (made again when a top-level value of the content
  changed in place), so an unchanged widget gets the same `content` object on every render.
- A registry widget's listeners are one object per widget id for the page's life (`widgetListeners`), in place of an inline
  handler.

No prop, event or slot changes; the widgets receive the same values.
