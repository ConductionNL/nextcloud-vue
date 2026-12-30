# Design: one chrome for every widget

Source of every size, order and label: the build maps in design-system (`screens-src/conduction/WidgetChrome.buildmap.md`, `screens-src/officeeu/WidgetChrome.buildmap.md`). This file records the decisions behind the code shape.

## Decisions

### D1. Widget actions are manifest data, resolved like header actions
`menuActions` takes the action shape of `headerActions`, `rowActions` and `bulkActions`. `CnWidgetRenderer` resolves it with `resolveWidgetHeaderActions(widget, context, 'menuActions')`, which already takes the list key, so `visibleWhen`, `disabledWhen` and the dispatcher work unchanged. `CnWidgetWrapper` draws the result in `CnActionsMenu`'s `#primary-items` slot as `NcActionButton`s, followed by one `NcActionSeparator` when the list is not empty.
Alternative rejected: a slot per widget type. It would make "Nieuwe taak" code, not configuration (procedures are configuration).

### D2. Menu order: the widget's own actions first
`lead-items`, widget actions (+ separator), Vernieuwen, Widget aanpassen, Widget verbergen, separator, Documentatie, Functie aanvragen, Probleem melden, `action-items`. Ruben approved this order on 18 December. Group B is never empty, so its closing separator is always drawn.

### D3. "Widget aanpassen" and "Widget verbergen" are events, not behaviour
`CnWidgetWrapper` emits `configure` and `hide`; it does not know about layouts. `CnDashboardPage` handles them with the paths it already has: `configureWidget` (the edit-mode cog's form, now also outside edit mode) and the layout panel's `hidden` flag plus a layout save. A wrapper outside a dashboard hides the two items (`showConfigure`, `showHide`, default `false`, set by `CnDashboardPage`).

### D4. One footer link, provided by the widget, drawn by the wrapper
`headerLink.placement` defaults to `footer`. `CnObjectListWidget.viewAllRoute` and `CnTasksWidget.viewAllRoute` stop drawing their own link and provide `cnWidgetFooterLink` (`{ label, route | href }`), the way `WIDGET_HEADER_ACTIONS` is provided today. The wrapper draws one centred footer link from either source; an explicit `headerLink` wins.

### D5. Row completion is a column type, not a mode of selection
`rowCheck: { field, doneValue, undoneValue?, undo? }` adds a leading `check` column to `CnDataTable` (before the title, separate from the `selectable` column). Toggling PATCHes `field` through the object store, keeps the row 600 ms with `cn-table-row--done`, then removes it with a 160 ms height transition (none under `prefers-reduced-motion`) and shows an undo toast for 6 s with `role="status"`. Undo PATCHes `undoneValue` (default: the value before the toggle) and re-inserts the row at its index. If the PATCH fails the row stays and the error is shown; nothing is removed optimistically before the server answered.
Alternative rejected: reuse `CnTasksWidget`'s viewer-only completion. It only works for Nextcloud tasks of the viewer, not for OpenRegister objects.

### D6. `patch` action type is an alias over `object-op`
The dispatcher already has `{ type: 'object-op', op: 'patch', values: {...} }`, which writes through the object store, resolves tokens in `values` (`resolveDeepTokens`) and leaves authorization to OpenRegister (ADR-022, ADR-023). The board's `{ type: 'patch', set: {...} }` becomes a thin alias that maps `set` to `values` and calls that case, so there is one write path. `@user` is resolved through the existing token context; if that context has no current-user token yet, it is added there, not in the alias.

### D7. Empty means empty
`CnCellRenderer.applyBuiltinFormat()` and the aggregate fallbacks return `''`. `emptyValue` and `emptyValueBy` stay. The relative date format `{ style: 'date', relative: 'week' }` renders Vandaag, Morgen, Gisteren, a weekday with date inside the week and a date outside it, in a `<time datetime>`, with `cn-cell--today` and `cn-cell--overdue` (overdue only while the row is not done).

### D8. One hover rule, on the wrapper
`.cn-widget-wrapper--interactive:hover` and `:focus-within` draw `border-color: var(--color-primary-element)` and `box-shadow: 0 2px 8px var(--color-box-shadow)`, 160 ms, no transform. The wrapper is mounted by the dashboard and detail hosts, not by `CnWidgetRenderer`, so the wrapper decides: an `interactive` prop, a header link, or content that acts, matched with `:has(.cn-kpi-card--clickable)` and `:has(.cn-table-row--linked)` (`:has()` is already used across the stylesheets). `kpi-card.css` keeps `cursor: pointer` and drops its border/shadow hover and the card-fit `:has()` rule. A stat card stays one tab stop.

### D9. Labels
nl "Probleem melden" replaces "Een bug melden". `actionsMenuLabel` defaults to "Acties voor {title}" built from `displayTitle`, falling back to "Acties" without a title.

## Risks
- The two default changes (footer placement, empty cells) are visible in every consumer at once. They are what the boards ask for; Launchpad's repair step covers stored boards, and the opt-outs are one key each.
- Row removal after completion changes the row count under an open pagination. The table re-fetches the current page after the undo window closes instead of shifting rows client-side across pages.
