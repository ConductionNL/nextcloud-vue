## 1. Component

- [x] 1.1 Create `src/components/CnNavCardGrid/CnNavCardGrid.vue`: `props.entries: navCardEntry[]`, renders `CnWidgetWrapper` chrome + a CSS grid of cards (label, description, icon), matching `CnWidgetCardGrid.vue`'s docblock/style conventions.
      > src/components/CnNavCardGrid/CnNavCardGrid.vue (CnWidgetWrapper chrome, CSS grid of cards).
- [x] 1.2 Render each card as `<router-link>` (resolvable `route`), `<a>` (`href`), or a disabled non-interactive element (unresolvable `route`) — no custom keyboard/tabindex logic.
      > router-link / a / disabled element; CnNavCardGrid.spec.js "a route entry renders a router-link", "an href entry renders a plain anchor".
- [x] 1.3 Inject `cnManifest` and `cnMenuCounts`; resolve `count: "auto"` via `route` → page id → `config.register`/`schema` → `cnMenuCounts[register][schema]`; render integer counts as-is; render no badge when unresolved.
      > injects cnManifest + cnMenuCounts; CnNavCardGrid.spec.js count:"auto" and integer-count tests.
- [x] 1.4 Implement disabled-route detection against `cnManifest.pages`; add `aria-disabled="true"`; emit one deduplicated `console.warn` per unresolved entry id per mount.
      > aria-disabled on an unresolved route, one warn per entry; spec "warns exactly once".
- [x] 1.5 Wire `description` via `aria-describedby`; do not set `aria-label` anywhere on a card.
      > aria-describedby, no aria-label; spec tests for both.
- [x] 1.6 Create `src/components/CnNavCardGrid/index.js` barrel; export from `src/components/index.js` and `src/index.js` (mirror `CnWidgetCardGrid`'s export shape).
      > src/components/index.js:390 and src/index.js export CnNavCardGrid.

## 2. Registry and hydration wiring

- [x] 2.1 Register `'nav-card-grid': CnNavCardGrid` in `src/components/CnWidgetGrid/builtInWidgets.js` `BUILT_IN_WIDGETS`, with a JSDoc note matching the file's existing per-key documentation style.
      > BUILT_IN_WIDGETS['nav-card-grid'] in builtInWidgets.js with its doc note; CnBuiltInWidgets.spec.js.
- [x] 2.2 Extend `CnAppRoot.vue` `_hydrateMenuCounts()`'s target collection to also walk `manifest.pages[].widgets[]` for `widgetKey === "nav-card-grid"` entries with `count: "auto"` + resolvable `route`, merging into the same de-duplicated batched-counts call.
      > CnAppRoot `_hydrateMenuCounts()` walks pages[].widgets[] nav-card-grid entries.

## 3. Unit tests

- [x] 3.1 Test: label, description, and icon render per entry.
      > CnNavCardGrid.spec.js label/description/icon tests.
- [x] 3.2 Test: `route` renders a `router-link`; `href` renders an `<a>`; the two are mutually exclusive in rendered output.
      > CnNavCardGrid.spec.js route vs href tests.
- [x] 3.3 Test: `count: "auto"` reads `cnMenuCounts` via injected `cnManifest` page resolution; integer `count` bypasses `cnMenuCounts`.
      > CnNavCardGrid.spec.js count tests.
- [x] 3.4 Test: an unresolvable `route` renders the card disabled (`aria-disabled="true"`, non-navigating) rather than omitted, and warns exactly once.
      > CnNavCardGrid.spec.js disabled + warn-once tests.
- [x] 3.5 Test: no `aria-label` attribute is present on any rendered card.
      > CnNavCardGrid.spec.js "no rendered card carries an aria-label attribute".
- [x] 3.6 Test (`CnAppRoot`): `_hydrateMenuCounts()` collects targets from a `nav-card-grid` widget's entries and populates `cnMenuCounts`; existing `menu`-only hydration behavior is unchanged when no `nav-card-grid` widget is present.
      > CnAppRoot.spec.js "collects (register, schema) targets from a nav-card-grid widget" and the menu-only unchanged test.

## 4. Manifest-only render and keyboard tests

- [x] 4.1 Integration test: a v2 manifest with a `type: "dashboard"` page + one full-grid `widgetKey: "nav-card-grid"` widget, mounted through the normal `CnWidgetGrid`/`CnPageRenderer` resolution path with no consumer `cnRegistry` override, renders the entries correctly.
      > tests/components/CnNavCardGridManifestOnly.spec.js: a validated dashboard page with one full-grid nav-card-grid widget renders both cards through CnWidgetGrid with an empty registry; red when the widgetKey is wrong.
- [x] 4.2 Keyboard test: Tab reaches a card; Enter activates it (assert the triggered navigation/route), using Vue Test Utils' `trigger('keydown.enter')` or equivalent — not an assumption.
      > e2e/cn-nav-card-grid.e2e.js on the vite harness, 3/3 in Chromium on 5 Dec (Tab reaches the card, Enter opens its href). The Enter test now serves example.org locally and waits for the url, so it no longer depends on the network.

## 5. Docs

- [x] 5.1 Write `src/components/CnNavCardGrid/CnNavCardGrid.md` matching `CnWidgetCardGrid.md`'s structure (props table, usage example, a11y notes), then regenerate `docs/components/_generated/CnNavCardGrid.md` via the repo's doc-generation script; pass `npm run check:docs` / `check:jsdoc`.
      > src/components/CnNavCardGrid/CnNavCardGrid.md, docs/components/cn-nav-card-grid.md, _generated/CnNavCardGrid.md fresh; check:docs green, check:jsdoc 100% (4/4).

## 6. Verification

- [x] 6.1 `npm test` green (new component, registry, and CnAppRoot hydration tests).
      > 5 Dec: CnNavCardGrid, ManifestOnly, CnBuiltInWidgets, CnAppRoot 109/109.
- [x] 6.2 `npm run lint` clean on all touched/new files.
      > eslint clean on the component, registry, specs and e2e.
- [x] 6.3 Confirm `hydra-gate-dashboard-antipattern`'s matcher does not fire on a `type:"dashboard"` page carrying one full-grid `nav-card-grid` widget (it is a built-in `widgetKey`, not a custom registry component — read the gate's matcher before asserting this).

      > read hydra .claude/skills/hydra-gate-dashboard-antipattern: it matches only `config.widgets[]` entries of `type: "custom"` whose `#widget-<id>` slot renders CnDashboardPage, and custom pages used as widgets. A nav-card-grid entry is a built-in widgetKey in pages[].widgets[] with no slot template, so neither rule can fire.