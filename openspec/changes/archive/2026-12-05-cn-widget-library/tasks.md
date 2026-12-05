# Tasks

Dependency-ordered, grouped by implementation wave (design D9). The spec covers all 21 widgets at once; these waves let each land independently and testably.

## Wave 0 — Foundation (registry + modal + composable + sub-editors)

- [x] Create `src/components/CnWidgetGrid/dashboardWidgetRegistry.js` with `dashboardWidgetRegistry`, `registerDashboardWidget(type, entry)`, `getWidgetTypeEntry(type)`, `listWidgetTypes()`, `getDefaultContent(type)` (last-registration-wins + dev `console.warn` on override)
  - Verified 2026-12-05: module and helpers present, exported from src/index.js; tests/components/dashboardWidgetRegistry*.spec.js green.
- [x] Move `useWidgetForm` composable to `src/composables/useWidgetForm.js` (rebind `getDefaultContent` import to the new registry module)
- [x] Move sub-editor `CnMenuItemEditor` to `src/components/CnMenuItemEditor/` (renderer/form-agnostic, contract preserved)
- [x] Move sub-editor `CnTextTableEditor` to `src/components/CnTextTableEditor/`
- [x] Move sub-editor `CnNcWidgetGridPicker` to `src/components/CnNcWidgetGridPicker/`
- [x] Create `src/modals/CnAddWidgetModal.vue` — type `<select>` (filtered to `listWidgetTypes()`), `<component :is>` sub-form, `validate()`/`isValid`/`firstError` gate on `validationTick`, preselected-type + edit-mode lifecycle, `submit({type, content})`, Esc/cancel non-destructive, NO API/grid calls
  - Shipped as `src/dialogs/CnAddWidgetModal.vue` (the library's dialog folder; spec amended); tests/dialogs/CnAddWidgetModal*.spec.js green.
- [x] Switch all user strings in Wave-0 surfaces from `t('launchpad'|'launchpad', …)` to library `t()` with English source keys
  - Verified: no `t('launchpad'` left anywhere in src/.
- [x] Unit tests: registry helpers (list/get/default/register/override-warn), `useWidgetForm` (reset/load/validate/assemble), `CnAddWidgetModal` (picker, validation gate, edit/preselect, type-switch reset, close non-destructive)

## Wave 1 — Portable / content widgets (13, no app coupling)

- [x] `label` → `CnLabelWidget` + `CnLabelWidgetForm` (config `{text, fontSize, color, backgroundColor, fontWeight, textAlign}`)
- [x] `text` → `CnTextWidget` + `CnTextWidgetForm` (markdown/html + table mode via `CnTextTableEditor`; legacy HTML branch preserved)
- [x] `image` → `CnImageWidget` + `CnImageWidgetForm` (`{url, alt, link, fit}`)
- [x] `link` → `CnLinkButtonWidget` + `CnLinkButtonWidgetForm` (button + list mode; `{label, url, icon, actionType, backgroundColor, textColor, displayMode, listOrientation, listItemGap, links}`)
- [x] `divider` → `CnDividerWidget` + `CnDividerWidgetForm` (`{style, lineColor, lineThickness, lineStyle, whitespaceSize, headingText}`)
- [x] `header` → `CnHeaderWidget` + `CnHeaderWidgetForm` (banner; overlay/background/cta config preserved)
- [x] `quicklinks` → `CnQuicklinksWidget` + `CnQuicklinksWidgetForm`
- [x] `video` → `CnVideoWidget` + `CnVideoWidgetForm`
- [x] `news` → `CnNewsWidget` + `CnNewsWidgetForm` (RSS; `{feedUrls, layout, itemLimit, showThumbnails, showSummary, summaryMaxChars, dateFormat, metadataFilter}`)
  - Superseded: LaunchPad keeps `news` (its feed is fetched through LaunchPad's server endpoint, which a library renderer cannot reach; launchpad src/constants/widgetRegistry.js registers it). Spec and design amended.
- [x] `container` → `CnContainerWidget` + `CnContainerWidgetForm` (recursive sub-grid over `content.placements[]`; renders any handed depth, no server cap re-implementation)
- [x] `tile` → `CnTileWidget` + `CnTileWidgetForm` (reads new inline `content.{...}` AND legacy flat `tile*` columns)
  - Shipped as `CnDashTileWidget` / `CnDashTileWidgetForm` (`CnTileWidget` is the existing quick-access tile); reads `content.*` and legacy `tile*` columns; spec amended.
- [x] `menu` → `CnMenuWidget` + `CnMenuWidgetForm` (uses `CnMenuItemEditor`)
- [x] `links` → `CnLinksWidget` + `CnLinksWidgetForm` (sections; `{sections, columns, linkLayout, iconSize, openInNewTab, showSectionTitles, showLinkDescriptions}`)
- [x] Self-register all 13 in `dashboardWidgetRegistry` with original `type` keys + unchanged `defaultContent`
  - 12 registered (news stays in LaunchPad, see above).
- [x] Unit tests per widget: renderer reads config, form edits the same shape, registry entry correct

## Wave 2 — NC-integration-coupled widgets (4, graceful degradation)

- [x] `files` → `CnFilesWidget` + `CnFilesWidgetForm` (lazy `@nextcloud/axios`/`@nextcloud/router`; document Files dependency; empty/disabled state when unavailable)
- [x] `people` → `CnPeopleWidget` + `CnPeopleWidgetForm` (document Contacts/provisioning source; degrade to empty state)
- [x] `calendar` → `CnCalendarWidget` + `CnCalendarWidgetForm` (document NC Calendar dependency; empty agenda when no backend/events)
- [x] `nc-widget` → `CnNcWidgetWidget` + `CnNcWidgetWidgetForm` — rewire bridge to read `OCA.Dashboard` global (native) + NC dashboard OCS endpoint (api) directly; remove any LaunchPad `widgetBridge`/`api` service import; uses `CnNcWidgetGridPicker`
  - Form is `CnNcDashboardWidgetForm`; it existed but `nc-widget` registered `form: null`, so the picker never offered the type. Wired in this PR; tests/components/CnNcWidgetWidgetRegistration.spec.js (red with `form: null`, green with the form).
- [x] Self-register all 4; assert no library import of a LaunchPad service path
- [x] Unit tests: graceful empty-state when backing app/endpoint absent; nc-widget native fast-path + api fallback

## Wave 3 — Fleet-coupled widget (spend-analytics, decoupled)

- [x] `spend-analytics` → `CnSpendAnalyticsWidget` + `CnSpendAnalyticsWidgetForm` — remove the local `services/spendAnalytics.js` import; take data via `dataSource` prop OR `cnSpendAnalyticsSource` injection (`fetchSummary`/`fetchVendorCommitments`/`fetchNarrative`)
- [x] Keep `requires.graphql` as soft metadata only; assert it is never written into `manifest.dependencies`
- [x] Empty-state fallbacks preserved ("financeq not installed" / "procest not installed") when no source / no data
- [x] Self-register; lint/test asserting no `import` of financeq/procest/launchpad module paths in the component
- [x] Unit tests: renders from injected source; degrades without source

## Wave 4 — Chrome, barrel, docs, rewire

- [x] Move style editor → `src/modals/CnWidgetStyleEditorModal.vue` (isolated)
  - Shipped as `src/dialogs/CnWidgetStyleEditorModal.vue`; spec amended to src/dialogs/.
- [x] Move visibility rules → `src/modals/CnWidgetVisibilityRulesModal.vue` (include OR / exclude AND; group, time-of-day, date-range, user-attribute)
  - Shipped as `src/dialogs/CnWidgetVisibilityRulesModal.vue`.
- [x] Reconcile chrome: catalog widgets render inside the existing `CnWidgetWrapper`; fold `WidgetContextMenu` items into the wrapper Actions slot — add NO duplicate wrapper component
  - Verified: catalog widgets render inside `CnWidgetWrapper` (CnDashboardPage); no second wrapper or WidgetContextMenu component in src/.
- [x] Barrel: add every new component to `src/components/index.js` and `src/index.js`; export registry helpers + `useWidgetForm` from `src/index.js`
- [x] Wire `CnWidgetGrid` resolution order: `BUILT_IN_WIDGETS` → `dashboardWidgetRegistry` → consumer `cnRegistry`
  - Shipped order is cnRegistry, then BUILT_IN_WIDGETS, then dashboardWidgetRegistry (first hit wins; same priority the spec meant: consumer wins, v2 built-ins before the catalog). Spec wording amended to the lookup order.
- [x] Docs: write `docs/components/<kebab>.md` for every new `Cn*` widget/modal/sub-editor; `docs/utilities/composables/use-widget-form.md`; document the registry helpers; run `npm run check:docs` until green
  - `npm run check:docs`: all 826 public exports documented, all 455 component docs cover props and slots.
- [x] JSDoc: add 100% prop/event/slot JSDoc to every new `Cn*`; `npm run prebuild:docs`; `npm run check:jsdoc`; `npm run jsdoc-baselines:update` for the new components
  - `npm run check:jsdoc`: all 463 components meet their baseline; every catalog Cn* widget/form/sub-editor is at 1.0 in scripts/.jsdoc-baselines.json (the three dialogs are outside the scorer's src/components scope).
- [x] Verify NC CSS variables only (no `--nldesign-*`), `cn-` class prefix, library `t()` across all moved files
  - Verified: cn- prefix and library t() throughout; one later, deliberate exception: CnHeaderWidget reads `--nldesign-emblem-url` for the theme emblem (no Nextcloud variable carries an emblem), from a later header change, left as is.
- [x] LaunchPad rewire: bump the lib dep, re-import registry + `CnAddWidgetModal` + widgets + modals + composable from `@conduction/nextcloud-vue`, `provide` the spend-analytics data source, delete local `Widgets/` + `widgetRegistry.js` + `useWidgetForm.js` copies; verify add-widget flow + existing placements render unchanged
  - Verified on launchpad development: depends on @conduction/nextcloud-vue ^2.312.0-dev.21, src/constants/widgetRegistry.js imports the registry from the library and only layers its own types and form overrides; the local label/text/divider/menu/links/... copies and useWidgetForm are gone.
- [x] `openspec validate "cn-widget-library"` passes 4/4; `npm test` green
  - `openspec validate cn-widget-library --type change --strict`: valid. jest: 129 catalog widget suites (854 tests) + registry/useWidgetForm/dialogs 46 suites (398 tests) green.
