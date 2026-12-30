# Tasks: widget-chrome

Board canon: design-system `screens-src/conduction/WidgetChrome.buildmap.md` (36bf6a9). Run `npm test`, `npm run lint` and `npm run build` after each group; update JSDoc, `docs/components/*` and the generated partials with every prop, event or slot.

## 1. Menu
- [x] 1.1 (menuActions resolved per widget in CnDashboardPage.getWidgetMenuActions, since the dashboard, not CnWidgetRenderer, resolves header actions. 19 Dec rc-7, per the coordinator's 18 Dec 23:48Z decision: headerActions stay header buttons where approved boards draw them; an object list's Add goes to the menu only with `content.addPlacement: "menu"`, handed up through the wrapper's `cnWidgetMenuActions` registrar; REQ-WCH-001 reworded; tests/components/CnWidgetMenuAdd.spec.js) `menuActions` resolved in `CnWidgetRenderer` (`resolveWidgetHeaderActions(widget, context, 'menuActions')`); on a dashboard also list `headerActions` and an object list's `createAction`. spec_ref: REQ-WCH-001. files: src/components/CnWidgetRenderer/CnWidgetRenderer.vue, src/utils/widgetHeaderActions.js
- [x] 1.2 `CnWidgetWrapper` draws them in `CnActionsMenu#primary-items` + separator. spec_ref: REQ-WCH-001. files: src/components/CnWidgetWrapper/CnWidgetWrapper.vue
- [x] 1.3 Reorder `CnActionsMenu`: lead-items, primary-items, Vernieuwen, configure, hide, separator, trio, action-items. spec_ref: REQ-WCH-002. files: src/components/CnActionsMenu/CnActionsMenu.vue
- [x] 1.4 `showConfigure` / `showHide` props (default false), `configure` / `hide` events; `CnDashboardPage` sets them, opens the widget form outside edit mode, hides and saves the layout. spec_ref: REQ-WCH-003. files: CnWidgetWrapper.vue, CnActionsMenu.vue, src/components/CnDashboardPage/CnDashboardPage.vue
- [x] 1.5 Labels: `actionsMenuLabel` default "Acties voor {title}"; nl "Probleem melden"; new strings in l10n. spec_ref: REQ-WCH-004. files: CnWidgetWrapper.vue, l10n/*

## 2. Header and footer
- [x] 2.1 `headerLink.placement` defaults to `footer`; footer link centred, 40 px. spec_ref: REQ-WCH-004. files: CnWidgetWrapper.vue (its style block)
- [x] 2.2 (CnWidgetWrapper provides the `cnWidgetFooterLink` registrar and draws a handed-up link in its footer, an explicit `headerLink` wins; CnObjectListWidget and CnTasksWidget hand theirs up and draw their own only outside a card) Provide `cnWidgetFooterLink` from `CnObjectListWidget` and `CnTasksWidget`; drop their own see-all links. spec_ref: REQ-WCH-004. files: src/components/CnObjectListWidget/CnObjectListWidget.vue, src/components/CnTasksWidget/CnTasksWidget.vue
- [x] 2.3 `actions` slot drawn left of the menu; documented as the inline-edit exception. spec_ref: REQ-WCH-004

## 3. Actionable rows
- [x] 3.1 (18 Dec jc-7: `rowCheck` prop `{ field, doneValue, titleKey? }` draws the leading check column and emits `row-check { row, checked }`; tests/components/CnDataTableRowCheck.spec.js) `check` column type in `CnDataTable` (44 px button, 22 px box, labels, keyboard). spec_ref: REQ-WCH-005. files: src/components/CnDataTable/CnDataTable.vue, src/css/table.css
- [x] 3.2 (18 Dec jc-7: onRowCheck/undoRowCheck over a PATCH of the one field, showUndo 6 s; 18 Dec rc-8: after the 600 ms done state the row carries `cn-object-list-widget__row--leaving` (opacity 0 over 160 ms, none and no wait under reduced motion), then leaves; tests/components/CnObjectListWidgetRowCheck.spec.js) `content.rowCheck` in `CnObjectListWidget`: PATCH through the object store, done state 600 ms, leave transition (reduced motion: none), undo toast 6 s `role="status"`, undo restores the row; failure keeps the row. spec_ref: REQ-WCH-005
- [x] 3.3 Inline row action `variant: 'primary'`. spec_ref: REQ-WCH-006. files: src/components/CnRowActions/CnRowActions.vue
- [x] 3.4 `patch` action type in the dispatcher as an alias over `object-op` `op: 'patch'` (`set` -> `values`); `@user` through the token context. spec_ref: REQ-WCH-006. files: src/utils/actionsDispatcher.js
- [x] 3.5 `CnCalendarWidget content.joinAction`. spec_ref: REQ-WCH-007. files: src/components/CnCalendarWidget/CnCalendarWidget.vue

## 4. Cells
- [x] 4.1 Empty cells `''` in `applyBuiltinFormat()` and the aggregate fallbacks; flip the two dash tests. spec_ref: REQ-WCH-008. files: src/components/CnCellRenderer/CnCellRenderer.vue, src/components/CnDataTable/CnDataTable.vue
- [x] 4.2 (18 Dec rc-7: `formatWeekRelativeDate` in src/utils/boardDate.js; CnCellRenderer `format: { style: "date", relative: "week", doneField, doneValue }`; tests/utils/boardDate.spec.js, tests/components/CnCellRendererWeekDate.spec.js) Relative week date format with `cn-cell--today` / `cn-cell--overdue`, `<time datetime>`. spec_ref: REQ-WCH-008

## 5. Hover
- [x] 5.1 `.cn-widget-wrapper--interactive` (prop, header link) plus `:has()` for clickable stat cards and linked rows; one hover/focus rule. spec_ref: REQ-WCH-009. files: CnWidgetRenderer.vue, CnWidgetWrapper.vue (its style block)
- [x] 5.2 `kpi-card.css`: drop the clickable border/shadow hover and the card-fit `:has()` rule. spec_ref: REQ-WCH-009. files: src/css/kpi-card.css
- [x] 5.3 (18 Dec rc-8, from the coordinator's 13:53Z correction) `card.css`: a `.cn-card` inside a widget wrapper no longer scales or lifts on hover, so the wrapper rule is the only hover source on list widgets; card grids outside widgets keep theirs. spec_ref: REQ-WCH-009. files: src/css/card.css

## 6. Docs and release
- [x] 6.1 (18 Dec rc-8: menuActions in cn-widget-wrapper.md and cn-dashboard-page.md, rowCheck in cn-data-table.md and cn-object-list-widget.md, joinAction in cn-calendar-widget.md, showConfigure/showHide in cn-actions-menu.md and cn-widget-wrapper.md; check:docs green; check:jsdoc needs the docusaurus deps and runs in CI) Docs for `menuActions`, `rowCheck`, `joinAction`, the new props and events; `npm run check:docs`, `npm run check:jsdoc`.
- [ ] 6.2 (18 Dec rc-8: full jest 26194/26194 green at 1d0b2b5f; npm run lint had 1 error, a duplicate `variant` key in app-manifest-v2.schema.json from 3.3, merged into one key, schema 2.252.1; dev build not published yet; 19 Dec rc-7: full jest 3551 suites / 26200 tests green and npm run lint 0 errors after 1.1; the dev build publishes from development once this PR merges) Full vitest and lint once; publish the dev build.

## 7. Consumers (other repos)
- [ ] 7.1 Launchpad: conduction-boards and officeeu-boards seeds use the new keys; bump nextcloud-vue; repair step moving stored header links to the footer default (explicit settings untouched).
- [ ] 7.2 thematiq: drop the Conduction override's own widget `section:hover` rule. (18 Dec, pool jc-8: thematiq main's css/ has no `section:hover` or `.cn-card:hover` rule for the Conduction sets; the cobalt edge on cloud.conduction.nl comes from instance-side custom CSS, so nothing to drop in the repo; check that instance's custom CSS.)
