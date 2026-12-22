# Proposal: one chrome for every widget

## Why

Ruben, 18 December 2026: "For ALL widgets I would always expect the top right corner to be the ⋯ menu and the 'All tasks / Alle taken' link to be centered in the footer. I would expect the ⋯ menu to contain the default menu items (bug report, documentation etc) but also widget specific actions (like create task). I would expect every widget to be actionable (eg task to have a checkbox so that they can be completed from the widget)." And: "Mouse over of the kpi cards should be the same as on the other widgets."

Today the top right corner of a widget holds, depending on the widget, a header link, header action buttons, a collapse chevron and the ⋯ menu. The "see all" link sits in three places (header, `CnObjectListWidget`'s own footer, `CnTasksWidget`'s footer). Rows can open a record but not act on it. Empty cells show a dash. KPI cards and list widgets hover differently because two different stylesheets draw the hover.

The canon is the design-system boards `conduction/WidgetChrome`, `conduction/WidgetChromeDark`, `officeeu/WidgetChrome` and `officeeu/WidgetChromeDark` (design-system#1571, merged at 36bf6a9), with their build maps `screens-src/conduction/WidgetChrome.buildmap.md` and `screens-src/officeeu/WidgetChrome.buildmap.md`. Where this change and a board differ, the board wins.

## What changes

1. `menuActions`, a new widget manifest key with the action shape of `headerActions`, drawn first in the ⋯ menu. On a dashboard, `headerActions` and an object list's `createAction` are listed there too.
2. Two new menu items, "Widget aanpassen" (`configure`) and "Widget verbergen" (`hide`), wired in `CnDashboardPage`.
3. `headerLink.placement` defaults to `footer`, centred. `CnObjectListWidget` and `CnTasksWidget` hand their "see all" link to the wrapper. Only the ⋯ menu sits in the header's right corner.
4. `content.rowCheck` and a `check` column type in `CnDataTable`: complete a record from its row, with a done state, a leave animation and a 6 second undo toast.
5. `variant: 'primary'` on an inline row action, and a `patch` action type.
6. `CnCalendarWidget content.joinAction`: a "Deelnemen" pill on events with a call link.
7. Empty cells render `''` by default; `emptyValue` stays the opt-in. Dates within the week render relative, with today and overdue classes.
8. One hover and focus rule on `.cn-widget-wrapper--interactive`; `kpi-card.css` drops its own border and shadow hover.
9. Labels: nl "Probleem melden"; the menu trigger reads "Acties voor {title}".

## Impact

- Consumers: all five (OpenRegister, OpenCatalogi, Dossiq, Pipelinq, Launchpad) render `CnWidgetWrapper` and `CnDataTable`. Launchpad is the first to use the new keys (conduction-boards and officeeu-boards seeds); thematiq drops the Conduction override's own widget hover rule.
- Backwards compatibility: every new prop and key has a default. Two defaults change on purpose and are visible: a `headerLink` without `placement` moves from the header to the footer, and an empty cell shows nothing instead of a dash. Both follow the boards. A widget that wants the old look sets `placement: 'title'` or `emptyValue: '—'`. Launchpad gets a repair step that moves stored boards' header links to the new default without touching explicit settings.
- No prop, event or slot is removed. The `actions` slot keeps working (drawn left of the menu, for an unsaved inline edit).
- Theming: Nextcloud CSS variables only. The board look (`.cn-look-board`) sets the 44 px trigger and 52 px rows.
