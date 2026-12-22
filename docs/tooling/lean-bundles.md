---
id: lean-bundles
title: webpack lean bundles
---

# Lean app bundles (`withLeanBundles`, `@conduction/nextcloud-vue/webpack`)

```js
// webpack.config.js, as the LAST line
const { withLeanBundles } = require('@conduction/nextcloud-vue/webpack')

module.exports = withLeanBundles(webpackConfig)
```

Apply it after the app has set its own rules and `optimization`: it rewrites
what is there. It does not mutate the config it is given and accepts the
multi-compiler array form.

## What it changes

| Setting | Before | After |
|---|---|---|
| every `css-loader` (in `use`, `loader`, `oneOf`, nested `rules`) | `sourceMap` follows `devtool` | `sourceMap: false` |
| `optimization.splitChunks.chunks` | `'all'` | `'initial'` |
| each cache group with `chunks: 'all'`, set or inherited | takes async chunks too | `chunks: 'initial'` |
| `@nextcloud/vue`'s `dist/index.mjs` | has side effects (the package declares none) | `sideEffects: false` (rule appended to `module.rules`) |
| `@nextcloud/vue`'s `NcSelect`, `NcSelectUsers`, `NcProgressBar` chunks | read the body's style tokens per component | read once per page (loader rule appended to `module.rules`) |
| `@nextcloud/dialogs`' toast chunk (`dist/chunks/toast-*.js`) | carries the package's strings in all 37 languages (~290 KB minified, eager wherever a toast is shown) | each language is its own lazy chunk; the page loads only the reader's (`DIALOGS_L10N_RULE` appended to `module.rules`) |
| the app's `import … from '@nextcloud/l10n'` | `translate()` / `t()` / `n()` run DOMPurify on every answer | resolve to the library's lean module (`LeanL10nPlugin` appended to `plugins`; skipped when the library dist is not built) |
| the library's own bundled copy of `@nextcloud/dialogs` | shipped beside the app's copy of the same release (~280 KB minified twice) | the library's imports resolve to the app's copy when it is the same release (`SharedDialogsPlugin` appended to `plugins`; skipped when the library dist bundles none) |
| Vue's compile-time flags `__VUE_OPTIONS_API__`, `__VUE_PROD_DEVTOOLS__`, `__VUE_PROD_HYDRATION_MISMATCH_DETAILS__` | undefined when the app replaced `config.plugins` | defined (`true`, `false`, `false`; env overrides as in `@nextcloud/webpack-vue-config`) by `VueFeatureFlagsPlugin`, only those no DefinePlugin of the config defines |

A `chunks` **function** (top level or per group, e.g. "every entry but `leaves`") keeps its own filter and additionally requires an initial chunk (`chunk.canBeInitial()`). Cache groups with `chunks: 'async'` or `false` are left alone.
The JavaScript `devtool` is not touched: JS source maps stay.

## Why

Measured on opencatalogi's production build (25 Nov 2026, nc-vue 2.226.0):

| File (minified) | Before | After |
|---|---|---|
| `opencatalogi-shared-nc-vue.js` | 15.3 MB | 5.9 MB |
| `opencatalogi-main.js` | 9.0 MB | 4.9 MB (with the `@mdi/js` fix below) |

1. **CSS source maps inside the JavaScript.** css-loader turns its source maps
   on when `devtool` is set, and style-loader's module carries the map,
   `sourcesContent` included. The library's 1.4 MB stylesheet was in every
   page's JavaScript twice.
2. **A shared cache group that takes async chunks.** The usual
   `ncVue: { name: '<app>-shared-nc-vue', chunks: 'all', enforce: true }`
   group also takes modules that only an `import()` reaches. The library
   loads its icon packs (RVO 1.9 MB), charts (apexcharts), code editor
   (CodeMirror), map (Leaflet) and flow diagrams on demand, and that group
   moved all of them into the chunk every page loads. With `'initial'` they
   stay in their own chunks, fetched when a component needs them.

## The `@mdi/js` catalogue

`CnIconBrowser` and `CnIconPicker` load the full Material Design set on demand
for their "mdi" source. They import `@mdi/js/commonjs/mdi.js`, not `@mdi/js`:
an `import()` of a module marks every export of it used, and webpack shares
that module with the app's own `import { mdiAccount } from '@mdi/js'`, so the
whole 2.5 MB pack landed in the app's main bundle. A separate file keeps the
app's imports tree-shaken; the full set is only in the lazy `cn-icons-mdi`
chunk. Nothing to do in the app for this part: raise the library version.

## One `@nextcloud/vue` import, the whole of `@nextcloud/vue`

`@nextcloud/vue` 9 has no `sideEffects` field in its `package.json`, so webpack
must keep every module its index imports. One
`import { NcButton } from '@nextcloud/vue'` therefore bundled every component
it lists, with emoji-mart, the date picker and the markdown stack: 2.2 MB
minified for one button (measured 25 Nov 2026, @nextcloud/vue 9.9.0). The
index module only imports and re-exports, so `withLeanBundles` appends a rule
marking that one file free of side effects; webpack then links each name to
the component's own module, and a button costs 5 KB. Each component's own
modules and stylesheets keep their side effects.

The library's own dist already imports every Nc* component from its entry
(`@nextcloud/vue/components/<Name>`, rewritten at build time by
`rollup.nextcloud-vue-deep.mjs`), so this rule matters for the app's own
imports and for Nc* names an app takes from `@conduction/nextcloud-vue`.
Eager chunk of a one-line app, minified, everything but `vue` bundled:

| Entry imports | Before | After |
|---|---|---|
| `CnAppRoot` | 3.03 MB | 1.11 MB |
| `CnIndexPage` | 3.78 MB | 2.21 MB |
| `CnDetailPage` | 4.21 MB | 2.37 MB |
| `CnDashboardPage` | 3.44 MB | 1.89 MB |

## `NcSelect` reads the body style tokens once per page

In `@nextcloud/vue` (9.x up to at least 9.14.1), `NcSelect` and `NcSelectUsers`
compute an avatar size in every `setup()` by calling
`window.getComputedStyle(document.body).getPropertyValue(...)` twice: once
for `--default-clickable-area` and once for `--default-grid-baseline`.
`NcProgressBar` makes the same reads once, at module level. While the page is
still being built, each of these reads forces a style recalculation of the
whole document. Five selects on one page cost ten forced recalculations. On
the OpenRegister Registers page that was 73-85 ms of the warm load by CPU
profile (reference stack, 27 Nov 2026).

`withLeanBundles` appends `NEXTCLOUD_VUE_BODY_STYLE_RULE`, which sends exactly
those three chunks through `webpack/body-style-once-loader.js`. The loader
rewrites that one expression to a per-page memo (a `Map` on `globalThis`,
shared by every chunk). The values are theme size tokens that do not change
while a page is open, so every select renders the same avatar size. A chunk
without the expression passes through unchanged.

Registers page, 2 interleaved rounds x 7 warm loads: total 1519 / 1466 ms ->
1314 / 1253 ms, first useful content 1512 / 1424 ms -> 1160 / 1060 ms.

## `@nextcloud/dialogs` ships only the reader's language

`@nextcloud/dialogs` 8 inlines the translations of all its strings (toasts and
the file picker) for 37 languages into `dist/chunks/toast-*.js`. `showError` and
`showSuccess` import that chunk, so every app that shows a toast carried all 37
languages in its eager bundle: about 280 KB of `dossiq-main.js`.

`withLeanBundles` appends `DIALOGS_L10N_RULE`, which sends that chunk through
`webpack/dialogs-l10n-loader.js`. The loader takes the language array out of the
chunk and makes each language its own `data:` JSON module behind `import()`.
When the chunk runs it loads the language the package detected for the reader
and appends it to the same gettext instance (`addTranslations`). English readers
load nothing; a Dutch reader loads one ~10 KB chunk. A string asked before that
chunk lands (a toast in the first frames of a page) answers in English, as the
package does for a language it has no strings for. A chunk of another shape (a
later `@nextcloud/dialogs` release) passes through unchanged.

## Translations run DOMPurify only when they hold markup: `LeanL10nPlugin`

`@nextcloud/l10n`'s `translate()` passes every answer through `DOMPurify.sanitize`.
DOMPurify re-reads its whole configuration on each call and only then notices
that a string without `<` has nothing to clean, so it returns it unchanged.
A page that asks for thousands of labels pays that on every load: about
70 ms per dossiq list page.

`withLeanBundles` appends `LeanL10nPlugin`, which resolves the app's
`@nextcloud/l10n` imports to the library's `dist/esm/utils/leanL10n.js`.
The library's own imports go there too. That module re-exports the package
unchanged except `translate`/`t` and `translatePlural`/`n`. Those ask with
`sanitize: false` first and ask again, sanitized, when the answer contains `<`
or is empty, so every answer is the one `@nextcloud/l10n` gives. The module's
own import of the package and the `@nextcloud/l10n/gettext` subpath are left
alone. Add the plugin by hand (`new LeanL10nPlugin()`) to a config that does
not use `withLeanBundles`.

## One `@nextcloud/dialogs`: `SharedDialogsPlugin`

The library's dist bundles `@nextcloud/dialogs` (see `rollup.config.js`: apps
that alias an older release keep building). An app that uses the same release
itself then shipped the package twice in the chunks every page loads, once in
its own chunk and once in the shared `@conduction/nextcloud-vue` chunk. The
toast chunk alone is ~280 KB minified, nearly all of it the translations of
every language: opencatalogi's shared nextcloud-vue chunk went from 2,840,252
to 2,535,243 B (7 Dec 2026).

`withLeanBundles` appends `SharedDialogsPlugin`. When every chunk file the
library bundled exists under the same name in the app's own
`node_modules/@nextcloud/dialogs/dist/chunks` (the names carry a content hash,
so the same names mean the same release), the library's imports of its bundled
`dist/index.js` and `dist/chunks/*.js` resolve to the app's `dist/index.mjs`
and the same chunk files. Any other release, or an app without the package,
keeps the bundled copy. Add the plugin by hand (`new SharedDialogsPlugin()`) to
a config that does not use `withLeanBundles`.

## Vue's feature flags stay defined: `VueFeatureFlagsPlugin`

`@nextcloud/webpack-vue-config` defines Vue's compile-time flags in its
DefinePlugin. Many app configs replace `webpackConfig.plugins` wholesale (to
avoid a second `VueLoaderPlugin`) and drop that DefinePlugin with it. Vue,
pinia and vue-router guard their devtools code with `__VUE_PROD_DEVTOOLS__`;
an undefined global cannot be tree-shaken, so that code, `@vue/devtools-kit`
included, ships in production and its setup runs on every page.

`withLeanBundles` appends `VueFeatureFlagsPlugin` with the flags no
DefinePlugin of the config defines (`__VUE_OPTIONS_API__: true`,
`__VUE_PROD_DEVTOOLS__: false`, `__VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false`,
each overridable through the environment variable of the same name). A config
that defines them keeps its own values. Measured on dossiq (2 Dec 2026, prod
build): `dossiq-main.js` 1,748,068 -> 1,670,911 B, `dossiq-shared-vendor.js`
454,169 -> 444,250 B.

## Link the library stylesheet: `LibraryStylesheetCopy`

`import '@conduction/nextcloud-vue/css/index.css'` in an entry makes style-loader carry the ~1.1 MB sheet as text inside the bundle and insert it on every page load. A **linked** stylesheet stays parsed in the browser cache between loads. On the sandbox reference stack this took ~30-150 ms off warm loads (launchpad Workspace, opencatalogi Search, pipelinq Sales, OpenRegister Registers).

```js
// webpack.config.js
const { LibraryStylesheetCopy } = require('@conduction/nextcloud-vue/webpack')
webpackConfig.plugins.push(new LibraryStylesheetCopy()) // writes css/nextcloud-vue.css after emit
```

Then, on every page whose entry imported the sheet:

1. link it before the app's own style: `Util::addStyle('<appid>', 'nextcloud-vue');`
2. remove `import '@conduction/nextcloud-vue/css/index.css'` from that entry;
3. add `/css/nextcloud-vue.css` to `.gitignore`.

Options: `to` (default `css/nextcloud-vue.css`, relative to the app root) and `from` (default: the file `css/index.css` imports, i.e. the sheet without the board-look block; `enableBoardLookStyle()` still adds that block at runtime). `libraryStylesheetSource()` returns that default path.

Check each page that loads a split shared chunk (admin settings, dashboard widgets): it must link the sheet too, or its library components render unstyled.

## Link the bundle's own component styles too: `mini-css-extract-plugin`

`LibraryStylesheetCopy` takes the library's sheet out of the JavaScript, but every component's own `<style>` block (the library's SFCs, `@nextcloud/vue`'s component CSS, the app's own) still goes through style-loader: the main entry and the shared library chunk insert them as 60-100 `<style>` tags while they run, on every page load. Extract them as well, and link the sheets the way `css/nextcloud-vue.css` is linked:

```js
// webpack.config.js
const MiniCssExtractPlugin = require('mini-css-extract-plugin') // devDependency of the app
for (const rule of webpackConfig.module.rules) {
	if (Array.isArray(rule.use)) {
		rule.use = rule.use.map((loader) => ((loader === 'style-loader' || loader?.loader === 'style-loader')
			? MiniCssExtractPlugin.loader
			: loader))
	}
}
webpackConfig.plugins.push(new MiniCssExtractPlugin({
	// initial chunks (entries, the shared nc-vue chunk): css/<appid>-<name>.css, linked by the pages
	filename: ({ chunk }) => '../css/' + (chunk.name.startsWith(appId + '-') ? chunk.name : appId + '-' + chunk.name) + '.css',
	// an on-demand chunk's sheet loads beside the chunk, from js/
	chunkFilename: appId + '-[name].css?v=[contenthash]',
	// the order notes are between independent, scoped component sheets that lazy chunks share
	ignoreOrder: true,
}))
```

Then link each initial chunk's sheet on the page that loads it, after `nextcloud-vue`: `Util::addStyle($appId, $appId . '-shared-nc-vue'); Util::addStyle($appId, $appId . '-main');` (and the settings, portal, add-in pages for their entries), git-ignore `/css/<appid>-*.css`, and let the build fail when a sheet a template links was not emitted (an `afterEmit` check, as the shared-chunk check most apps already have). An entry that imports no CSS emits no sheet; link only what the build writes.

Measured on the sandbox reference stack (11 Dec 2026, interleaved A/B, 7 warm loads per round): launchpad Workspace over the floor +297/+288/+285 -> +174/+223/+205 ms and launchpad-main 3.32 -> 3.00 MB (launchpad#4066, merged); dossiq style recalc -15..-43 ms per load on My work, Cases and Tasks (dossiq#9548); pipelinq Tickets over the floor +246 -> +218 ms (pipelinq#4995). Screenshots were pixel-identical before and after on every page checked.

**Check the app's `@nextcloud/vue` version against core's first.** Nextcloud core injects its own `@nextcloud/vue` component CSS at runtime, after every linked sheet. When the app bundles the *same* `@nextcloud/vue` build as core (same `data-v-*` scope ids), core's copy now comes after the app's linked copy and wins ties against `@nextcloud/vue`'s own cross-component overrides: on portaliq (9.13.1, Nextcloud 34's build) NcAppNavigationSettings' `.button-vue__text { font-weight: normal }` lost to core's NcButton rule and the navigation's "Advanced" button turned bold. Apps on another `@nextcloud/vue` build (launchpad, dossiq and pipelinq bundle 9.15.0) are not affected; compare a screenshot of the navigation settings button before and after.
