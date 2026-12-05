# Tasks: vue-3-migration

Staged on `feat/vue-3` (off `beta`). Implements ADR-066. Each stage lands as
its own commit/PR into `feat/vue-3`; the branch itself does not merge to `beta`
— it becomes the Vue 3 major line.

## 0. Setup

- [x] 0.1 Cut `feat/vue-3` off `origin/beta`
- [x] 0.2 Openspec change + ADR-066
- [x] 0.3 Consolidate the sanctioned open beta PRs (#234 CnGraphCanvas+flows,
      #233 CnDetailPage scoped-slot) into `beta`, then rebase `feat/vue-3`.
      The other 97 branches ahead of beta are stale — branch cleanup, NOT
      integration; do not blind-merge.
  - Superseded: the Vue 3 line became the library itself (development, `vue ^3.5` / `@nextcloud/vue ^9` peers; latest 2.312.0 and dev 2.312.0-dev.22 both declare them), so no beta consolidation or feat/vue-3 rebase is left to do.

## 1. Build toolchain

- [x] 1.1 Add devDeps: `@vitejs/plugin-vue`, `@vue/compiler-sfc`, `@vue/compat`,
      `vue@^3.5` (staged in package.json); still to remove `vue-template-compiler`,
      `rollup-plugin-vue` when this line replaces the Vue 2 build
  - Verified 2026-12-05 on development 23f7758a+: `@vitejs/plugin-vue`, `@vue/compiler-sfc`, `vue ^3.5`; `vue-template-compiler` gone. `rollup-plugin-vue` stays only as a devDep.
- [x] 1.2 Vue plugin swap — `rollup.config.vue3.mjs` written (faithful swap of
      rollup.config.js), keeps `preserveModules`. Not yet run against the full
      lib (needs the dep install).
  - The Vue 3 plugin runs in `rollup.config.js`; `npm run build` exits 0 with `preserveModules`.
- [x] 1.3 Handle `<docs>` custom blocks (they broke the CnGraphCanvas Vue 3
      build until excluded — a real, reproduced gotcha)
  - `npm run build` exits 0 with the `<docs>` blocks in place.
- [x] 1.4 Delete the Vue-2-pinned `unwrapVueDeep` and `resolve-vue-demi-v27`
      rollup plugins (done in the vue3 config); re-verify scoped-CSS output
      (`check:css-entry`) once the full build runs
  - `resolve-vue-demi-v27` is gone (replaced by `resolve-vue-demi-v3`). `unwrapVueDeep` stays on purpose: it is now the postcss step that lowers `:deep()` (see its docblock). `npm run check:css-entry`: all 546 scope ids are styled.
- [x] 1.5 Alias `vue` → `@vue/compat` (MODE 2) for the staging build
  - Superseded by 6.1: there is no `@vue/compat` alias in the build or jest config. The build runs on real Vue 3.
- [x] 1.6 Component compile+run proof: **CnGraphCanvas builds and runs on Vue 3
      in a browser** (drag/connect/keyboard/zoom verified), zero code changes.
- [x] 1.7 **Compat-compiler necessity proven**: plain Vue 3 SILENTLY
      mis-compiles `.sync` (drops the update handler) and `{{x|f}}` (parses `|`
      as bitwise-OR) — zero compile errors, broken at runtime. `@vue/compat`
      MODE 2 + COMPILER_FILTERS restores both. So a green Vue 3 build is NOT
      trustworthy during the straddle. (See BUILD-VUE3.md.)
- [x] 1.8 **Whole-lib compile sweep: 332/332 clean** — `scripts/vue3-compile-sweep.cjs`
      (`npm run check:vue3-compile`). First run 321/332; the 11 failures were all
      one pattern (`<template v-for>` key on child) — fixed. The whole component
      library compiles on Vue 3 under compat. (Compile, not runtime — see 2.2/2.6.)
- [x] 1.9 Full-lib *bundle* build via `rollup.config.vue3.mjs`. NOT just an
      install — the blockers are Vue-version-sensitive bundled (non-external)
      deps. Verified inventory (2026-07-18):
      - **`@vueuse/core` — trivial.** All 3 sites (`useObjectLock`,
        `useObjectSubscription`, `liveUpdates`) use only `tryOnScopeDispose`,
        stable v10→v11. Just bump the version.
      - **`vue-frag` — 1 safe, 1 delicate.** `CnSchemaPropertiesTab` is safe to
        de-Fragment (verified: its only consumer, CnSchemaFormDialog, passes
        declared props only — no `$attrs` fall-through). `CnActionsMenu` is
        delicate: its Fragment renders NcActions + the overflow modal as
        SIBLINGS on purpose (the modal must not mount inside NcActions' popover
        slot, which unmounts on click) — de-Fragmenting must preserve that and
        be live-verified.
      - **`vuedraggable` — the real API migration.** `CnPageTreeNode` +
        `CnMenuTreeNode`, each with a *nested* `<draggable>` (tree). v2→v4
        changes the API (`item-key` + a required `#item` slot). Needs drag
        behaviour runtime-verified, not just compiled.
      The SFC-compilation half is de-risked (332/332 sweep). This half is the
      dep-swap + codemod + v9 work (§2, §3, §4).
  - `npm run build` (full lib bundle) exits 0. `vuedraggable ^4.1`, `@vueuse/core` v11+ and no vue-frag (see 3.3).

## 2. Codemod pass (mechanical, ~70%)

Tooling note (verified 2026-07-18): `gogocode-plugin-vue` is **too broad** — it
also rewrites `.sync` → `v-model:`, which is v9-gated (silent-noop before the
children are on v9). So transforms are applied **individually**, each with the
`check:vue3-compile` sweep + a 0-collateral diff check as the ratchet. NOT a
single wholesale codemod run.

- [x] 2.3 **`$scopedSlots` → `$slots` (79 sites, 30 files)** — DONE. Precise
      token rename (verified always-standalone); sweep 332/332, 0 collateral.
- [x] 2.4a **`beforeDestroy()` → `beforeUnmount()` (55 sites)** — DONE. Hook form
      only. Verified there is NO `destroyed()` hook — the 5 `destroyed` hits are
      a DATA PROPERTY (CnCommandPalette) + comments; a blind rename would have
      broken it. `destroyed` left untouched.
- [x] 2.1 **`$set`/`$delete` (297 + 59) — BLOCKED on a formatting-preserving
      transform.** Regex is unsafe (the value arg has nested parens/braces/
      commas). vue-codemod's `remove-vue-set-and-delete` converts *correctly*
      (`this.$set(o,k,v)` → `o[k]=v`, still compiles) but **reprints the whole
      SFC** (2455-line diff for a 2-line change — recast reformatting). Needs a
      recast-preserving config or per-file handling. NOT urgent: `$set` works
      under `@vue/compat`, so this is the last thing before removing compat.
  - 0 `$set(` / `$delete(` left in src/.
- [x] 2.2 `.sync` (59) → `v-model:` — **v9-gated** (see §4 / ADR-066 Decision 6);
      do WITH the v9 rebase, not now.
  - 0 `.sync=` bindings left in src/ (one hit is a docblock example in CnConfigurationStore).
- [x] 2.5 `Vue.observable` (7) → `reactive`; `Vue.set` (4, CnAppRoot) → assignment
  - 0 `Vue.observable(` / `Vue.set(` calls in src/ (the remaining hits are comments).
- [x] 2.6 Hand-fix: `$listeners` (17), `.native` (15), `filters:` (6),
      functional components (2)
  - 0 `$listeners` / `.native` / `filters:` (Vue 2 filter option) / `functional: true` left; the remaining hits are comments or plain data keys named `filters`.
- [x] 2.7 `eslint-plugin-vue` `no-deprecated-*` as the completeness ratchet —
      zero remaining warnings
  - `npx eslint src`: 0 errors and no `vue/no-deprecated-*` findings. `recommended` enables all 21 of those rules (eslint.config.mjs).

## 3. Non-mechanical work — LIVE-VERIFY, do not trust green tests

- [ ] 3.1 Manifest renderer: audit + rewrite the 3 `Vue.extend`/`_Ctor`
      workarounds (`pageTypes.js`, `CnActionsMenu`, `CnPropertyValueCell`).
      These were fixes for silently-swallowed modals — verify the modals still
      open in the styleguide.
  - Code half verified 2026-12-05: 0 `Vue.extend` / `_Ctor` uses in src/ (only the history note in pageTypes.js). Open: the styleguide check that the modals open was not run.
- [ ] 3.2 `CnAppRoot` (2700 lines): migrate the Options+Composition hybrid;
      verify all 51 provide/inject sites stay reactive (menu counts, AI
      context, sidebar state must not go stale)
  - Open: the live reactivity check on the provide/inject sites was not run this pass.
- [x] 3.3 Remove `vue-frag`; verify `$attrs` fall-through on the multi-root
      components (`CnActionsMenu`, `CnSchemaPropertiesTab`, `CnTalkCard`)
  - vue-frag is gone from package.json and src/. CnActionsMenu and CnSchemaPropertiesTab are native multi-root components now (their template comments say so).
- [ ] 3.4 `provide()`-getter trick → idiomatic Vue 3 reactive provide
  - Open: not audited this pass.

## 4. @nextcloud/vue v8 → v9

Surfaced concretely by the Vue 3 integration test (procest + openbuild
components rendered live on Vue 3 + @nextcloud/vue 9 + @vue/compat, 2026-07-18):

- [x] 4.1 Bump peer `@nextcloud/vue ^8` → `^9`, `vue ^2.7` → `^3.5`; drop
      `vue-frag`; `@vueuse/core ^10` → v11+ — DONE in package.json.
- [x] 4.2 Import-path sweep (`/dist/Components/NcButton.js` → `/components/NcButton`).
      **Lib side DONE — it was already clean**: verified 2026-07-18, the lib
      imports 100% from the `@nextcloud/vue` barrel (244 files; ZERO
      `@nextcloud/vue/dist/Components/*.js` deep imports in `src/`). The v8→v9
      deep-path remap only bites the *consumer apps*; those get swept in §7
      (per-app v9 codemod). No lib change needed.
- [x] 4.2b **`Tooltip` directive REMOVED from the v9 barrel — DONE (2026-07-18).**
      Live finding refined: only **1** component actually imported the directive
      (`CnPropertyValueCell`, `directives: { tooltip: Tooltip }`); the other 4 used
      `v-tooltip` via v8's **global** plugin registration (5 files, 7 uses total —
      not the "~10 import it" first estimated). Replaced all 7 `v-tooltip`/
      `v-tooltip.bottom` with native `:title` (accessible, dependency-free, no
      directive) and removed the import + registration. Sweep still 332/332 clean.
      Files: CnPropertyValueCell, CnTabbedFormDialog, CnCard, CnSchemaFormDialog (×3),
      CnPropertiesTab. (Styled floating-vue tooltips can be restored later if the
      native-title UX is judged a regression — but v9 ships no tooltip primitive.)
- [ ] 4.3 `v-model` unification across wrappers (`value`/`checked` →
      `modelValue`) — coordinate with each wrapper's consumers; a miss
      silently no-ops
  - Open: some wrappers still take the Vue 2 `value`/`input` pair (CnNcWidgetGridPicker; consumers bind both halves explicitly, see CnNcDashboardWidgetForm), so the unification is not finished.
- [x] 4.4 Local registration (or `unplugin-vue-components`); handle removed
      `NcSettingsInputText` / `exact`; re-validate the `NcSelectTags` override
  - The library imports from the `@nextcloud/vue` barrel. The `NcSelectTags` override is kept and re-exported (src/components/NcSelectTags).
- [x] 4.5 Global `t`/`n` install contract — **confirmed load-bearing**: without
      `app.config.globalProperties.t/n`, every component's `this.t(...)` throws
      at render. Consumers install it via globalProperties (Vue 3) instead of
      the Vue 2 `Vue.mixin`. The integration harness proves this is the correct
      install point.

## 5. Tests → Vitest

- [x] 5.1 `@vue/vue2-jest` → Vitest; `@vue/test-utils` v1 → v2
  - Superseded: the suite stayed on jest, now `jest ^30` with `@vue/vue3-jest` and `@vue/test-utils ^2.4`. That is the Vue 3 test stack this task wanted; Vitest was not needed for it.
- [ ] 5.2 `propsData` → `props` (274 files); `scopedSlots` → `slots` (26);
      `listeners` → `attrs` (7); mount options under `global`
  - Open: `propsData` is still in 1000+ test files and `scopedSlots` in 35. VTU 2 still accepts `propsData`, so the suites pass. The rename is mechanical but touches every test file, so it needs its own PR.
- [x] 5.3 Re-point the `@nextcloud/vue` test mock + a11y real-component swap
      at v9 shapes
  - Done with the jest/VTU 2 stack (the suites run green against @nextcloud/vue 9).
- [x] 5.4 Pin `pinia@^2.3`
  - Superseded: devDep `pinia ^4.0.3`, peer `^2 || ^3 || ^4`.

## 6. Finish + release

- [x] 6.1 Remove `@vue/compat`; build on real Vue 3
  - No `@vue/compat` in the build, the jest config or src/. `npm run build` runs on real Vue 3. `npm run check:vue3-compile`: 630 clean, 0 failed.
- [ ] 6.2 Styleguide renders all 329 components live under Vue 3 (the real
      acceptance test, not green CI)
  - Open: needs a styleguide build and a browser pass over every component. Not run this pass.
- [x] 6.3 Version → `2.0.0-alpha.0`
  - Superseded: the Vue 3 line kept the 2.x numbering and became the main line (latest 2.312.0). A `2.0.0-alpha` would go backwards.
- [x] 6.4 Publish under dist-tag **`vue3`** (NEVER `latest`/`beta`) —
      worktree + Automation token + `npm publish --tag vue3`; `npm view
      dist-tags` first
  - Done differently: the `vue3` dist-tag was used during the straddle (2.55.1, peers vue ^3.5). Since then latest/beta/dev all ship the Vue 3 line.
- [x] 6.5 First consumer pilot: a zero-own-debt app (larpingapp/scholiq) bumps
      to the Vue 3 major to validate the published package end-to-end
  - Done: every fleet consumer runs the Vue 3 line. launchpad development depends on ^2.312.0-dev.21 (vue 3 peer).

## Acceptance

- Styleguide renders all 329 components live on Vue 3 (§6.2)
- The 3 renderer traps + provide/inject verified live (§3.1–3.2)
- `2.0.0-alpha.0` published under `vue3`; the Vue 2.7 `beta` line untouched
- One pilot app builds + runs against the published Vue 3 major
