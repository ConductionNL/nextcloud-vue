/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * `@conduction/nextcloud-vue/webpack` — build-config helpers for Nextcloud apps
 * that consume this library.
 *
 * THE PROBLEM
 * -----------
 * `@nextcloud/webpack-vue-config` hardcodes
 *
 *     output.publicPath = `/apps/${appName}/js/`
 *
 * That is correct only for an app installed under the server's own `apps/`
 * directory. Apps installed under `custom_apps/` — which is every app in a
 * docker-compose dev environment, and most production installs of a
 * non-bundled app — are served from a different prefix, and any app reachable
 * behind a subdirectory or a reverse proxy is too.
 *
 * The failure is worse than a 404. Nextcloud's front controller answers an
 * unmatched path with the web UI, so the browser requesting a lazy chunk at
 * the wrong prefix gets **HTTP 200 with `Content-Type: text/html`** — a full
 * HTML page where a JavaScript module was expected. What surfaces is:
 *
 *     Refused to execute script … because its MIME type ('text/html') is not
 *     executable, and strict MIME type checking is enabled
 *     ChunkLoadError: Loading chunk 42 failed
 *
 * A MIME refusal reads like a server misconfiguration, not a build-config bug,
 * and the network tab shows a green 200. Vue 2 builds hid this entirely by
 * emitting no async chunks at all, so it only appears once an app moves to
 * Vue 3 and code-splitting starts producing them.
 *
 * THE FIX
 * -------
 * `output.publicPath = 'auto'`. webpack then derives the prefix at runtime
 * from `document.currentScript.src` — the URL the entry bundle was actually
 * loaded from — so chunks resolve correctly under `apps/`, `custom_apps/`, a
 * subdirectory install, or behind a proxy, with no build-time knowledge of any
 * of them.
 *
 * USAGE
 * -----
 * ```js
 * // webpack.config.js
 * const { withPublicPath } = require('@conduction/nextcloud-vue/webpack')
 *
 * module.exports = withPublicPath(require('@nextcloud/webpack-vue-config'))
 * ```
 *
 * Or, if you already spread the upstream config:
 *
 * ```js
 * const { AUTO_PUBLIC_PATH } = require('@conduction/nextcloud-vue/webpack')
 *
 * module.exports = {
 *   ...base,
 *   output: { ...base.output, publicPath: AUTO_PUBLIC_PATH },
 * }
 * ```
 *
 * @module webpack
 */

'use strict'

const path = require('path')

/**
 * The value webpack understands as "derive the prefix at runtime".
 *
 * A string constant rather than a bare literal so a consumer can assert
 * against it in a config test instead of retyping `'auto'` and drifting.
 *
 * @type {string}
 */
const AUTO_PUBLIC_PATH = 'auto'

/**
 * Return a copy of a webpack config with a runtime-resolved `output.publicPath`.
 *
 * Does not mutate the input: `@nextcloud/webpack-vue-config` is a shared module
 * instance, and a config file that mutates it changes the object every other
 * `require` of it sees within the same build.
 *
 * Handles the array form (a multi-compiler config) as well as a single config
 * object.
 *
 * @param {object|object[]} config A webpack config, or an array of them.
 * @param {object} [options] Options.
 * @param {string} [options.publicPath] Override the value written. Defaults to
 *   {@link AUTO_PUBLIC_PATH}. Pass an explicit prefix only when you genuinely
 *   know it — a wrong literal is exactly the bug this helper exists to fix.
 *
 * @return {object|object[]} A new config (or array of configs) with
 *   `output.publicPath` set.
 *
 * @throws {TypeError} When `config` is not an object or array of objects.
 */
function withPublicPath(config, options = {}) {
	const publicPath = options.publicPath || AUTO_PUBLIC_PATH

	if (Array.isArray(config)) {
		return config.map((entry) => withPublicPath(entry, options))
	}

	if (config === null || typeof config !== 'object') {
		throw new TypeError('withPublicPath() expects a webpack config object or an array of them, got '
			+ (config === null ? 'null' : typeof config))
	}

	return {
		...config,
		output: {
			...(config.output || {}),
			publicPath,
		},
	}
}

/**
 * The `appVersion` define, resolved in the browser from the INSTALLED app.
 *
 * THE PROBLEM
 * -----------
 * `@nextcloud/vue` prints `<app name> <appVersion>` in the footer of every
 * NcAppSettingsDialog, and reads `appVersion` as a global the app's webpack
 * config defines. Apps defined it from `package.json` (a `0.1.0` nobody bumps,
 * so pipelinq read "pipelinq 0.1.0") or from `appinfo/info.xml` at build time.
 * The second is still wrong on every release: the release workflow writes the
 * release version into `info.xml` after the bundle is built, so dossiq
 * 0.4.48-beta said "dossiq 0.4.47-unstable". A build cannot know the version
 * it will be installed as.
 *
 * THE FIX
 * -------
 * Define `appVersion` as an EXPRESSION, not a literal. It runs once in the
 * browser and reads the app's `version` initial state, which the app's page
 * controller provides from what Nextcloud has installed
 * (`IAppConfig::getValueString($appId, 'installed_version')`). It reads the
 * same hidden input `@nextcloud/initial-state` `loadState()` reads; it cannot
 * import that package because a define is pasted into every module as code.
 * When the state is missing (a page that does not provide it, a test, a
 * worker without a document) it falls back to the build-time version.
 *
 * USAGE
 * -----
 * ```js
 * // webpack.config.js
 * const { appVersionDefine } = require('@conduction/nextcloud-vue/webpack')
 * new webpack.DefinePlugin({ appVersion: appVersionDefine('dossiq', readAppVersion()) })
 * ```
 * ```php
 * // the controller that renders the app's page
 * $this->initialState->provideInitialState('version', $this->appConfig->getValueString('dossiq', 'installed_version', ''));
 * ```
 *
 * @param {string} appId The app id, as used for its initial state.
 * @param {string} [fallback] The version to show when no initial state is
 *   present, normally the build-time `info.xml` version.
 * @param {object} [options] Options.
 * @param {string} [options.key] The initial-state key. Defaults to `version`.
 *
 * @return {string} A JavaScript expression for `webpack.DefinePlugin`.
 *
 * @throws {TypeError} When `appId` is empty.
 *
 * @spec openspec/specs/notification-preferences/spec.md
 */
function appVersionDefine(appId, fallback = '', options = {}) {
	const id = String(appId || '').trim()
	if (id === '') {
		throw new TypeError('appVersionDefine() needs the app id whose installed version it reads')
	}
	const key = String(options.key || 'version')
	const elementId = JSON.stringify('initial-state-' + id + '-' + key)
	const fallbackLiteral = JSON.stringify(String(fallback ?? ''))
	return '(function () {'
		+ ' try {'
		+ ' var el = typeof document !== "undefined" && document.getElementById(' + elementId + ');'
		+ ' if (el && el.value) {'
		+ ' var v = JSON.parse(atob(el.value));'
		+ ' if (typeof v === "string" && v !== "") { return v; }'
		+ ' }'
		+ ' } catch (e) {}'
		+ ' return ' + fallbackLiteral + ';'
		+ ' })()'
}

/**
 * Whether a `module.rules[].use` entry is css-loader.
 *
 * @param {string|object} entry A loader entry: a name or `{ loader, options }`.
 * @return {boolean}
 */
function isCssLoader(entry) {
	const name = typeof entry === 'string' ? entry : (entry && entry.loader)
	return typeof name === 'string' && /(^|[\\/])css-loader([\\/]|$)/.test(name)
}

/**
 * Set `sourceMap: false` on a css-loader entry.
 *
 * @param {string|object} entry A css-loader entry.
 * @return {object} The entry as `{ loader, options }`.
 */
function cssLoaderWithoutMaps(entry) {
	const base = typeof entry === 'string' ? { loader: entry } : entry
	const options = base.options && typeof base.options === 'object' ? base.options : {}
	return { ...base, options: { ...options, sourceMap: false } }
}

/**
 * Turn css-loader's source maps off in one rule (and its `oneOf` / `rules`).
 *
 * @param {object} rule A webpack rule.
 * @return {object} A new rule.
 */
function withoutCssMaps(rule) {
	if (!rule || typeof rule !== 'object') {
		return rule
	}
	const out = { ...rule }
	if (Array.isArray(out.oneOf)) {
		out.oneOf = out.oneOf.map(withoutCssMaps)
	}
	if (Array.isArray(out.rules)) {
		out.rules = out.rules.map(withoutCssMaps)
	}
	if (isCssLoader(out.loader)) {
		const options = out.options && typeof out.options === 'object' ? out.options : {}
		out.options = { ...options, sourceMap: false }
	}
	const use = Array.isArray(out.use) ? out.use : (out.use && typeof out.use !== 'function' ? [out.use] : null)
	if (use && use.some(isCssLoader)) {
		out.use = use.map((entry) => (isCssLoader(entry) ? cssLoaderWithoutMaps(entry) : entry))
	}
	return out
}

// @nextcloud/vue's index: imports and re-exports only, safe to skip.
const NEXTCLOUD_VUE_INDEX_RULE = Object.freeze({
	test: /[\\/]node_modules[\\/]@nextcloud[\\/]vue[\\/]dist[\\/]index\.mjs$/,
	sideEffects: false,
})

// @nextcloud/vue's chunks that read the body's custom properties with
// getComputedStyle() per component: read them once per page instead.
const NEXTCLOUD_VUE_BODY_STYLE_RULE = Object.freeze({
	test: /[\\/]node_modules[\\/]@nextcloud[\\/]vue[\\/]dist[\\/]chunks[\\/](NcSelect|NcSelectUsers|NcProgressBar)(-[\w-]+)?\.mjs$/,
	use: Object.freeze([path.join(__dirname, 'body-style-once-loader.js')]),
})

// @nextcloud/dialogs' toast chunk inlines all 37 languages of its strings:
// load the reader's language as its own chunk instead.
const DIALOGS_L10N_RULE = Object.freeze({
	test: /[\\/]@nextcloud[\\/]dialogs[\\/]dist[\\/]chunks[\\/]toast-[\w-]+\.m?js$/,
	use: Object.freeze([path.join(__dirname, 'dialogs-l10n-loader.js')]),
})

// The library's lean `@nextcloud/l10n` (dist/esm/utils/leanL10n.js): same
// answers, DOMPurify only for translations that hold markup.
const LEAN_L10N = path.join(__dirname, '..', 'dist', 'esm', 'utils', 'leanL10n.js')

/**
 * A webpack plugin that resolves the app's `@nextcloud/l10n` imports to the
 * library's lean module, except that module's own import of the package.
 *
 * `@nextcloud/l10n`'s `translate()` runs `DOMPurify.sanitize` over every
 * answer, and DOMPurify re-reads its whole configuration on each call before
 * it returns a string without `<` unchanged: ~20-40 us per call, thousands of
 * calls per page load. The lean module asks unsanitized first and sanitizes
 * only an answer that contains `<`, so every answer is the one l10n gives.
 */
class LeanL10nPlugin {
	/**
	 * @param {string} [lean] The lean module's file (default: the library's dist).
	 */
	constructor(lean = LEAN_L10N) {
		this.lean = lean
	}

	/**
	 * @param {object} compiler The webpack compiler.
	 */
	apply(compiler) {
		compiler.hooks.normalModuleFactory.tap('LeanL10nPlugin', (factory) => {
			factory.hooks.beforeResolve.tap('LeanL10nPlugin', (data) => {
				const issuer = data && data.contextInfo ? data.contextInfo.issuer : ''
				if (data && data.request === '@nextcloud/l10n' && path.resolve(issuer || '.') !== this.lean) {
					data.request = this.lean
				}
			})
		})
	}
}

// The copy of @nextcloud/dialogs the library's dist bundles (rollup.config.js
// bundles it for apps that alias an older release).
const BUNDLED_DIALOGS = path.join(__dirname, '..', 'dist', 'esm', 'node_modules', '@nextcloud', 'dialogs')

/**
 * A path with its symlinks resolved, or the path itself when it does not exist.
 *
 * @param {string} file The path.
 * @return {string} The real path.
 */
function realPath(file) {
	try {
		return require('fs').realpathSync(file)
	} catch {
		return file
	}
}

/**
 * The app's own copy of a package, as Node resolves it from the app.
 *
 * @param {string} name The package name.
 * @param {string} context The app's directory.
 * @param {boolean} [keepLinks] Keep symlinked directories in the path, as webpack does with `resolve.symlinks: false`.
 * @return {string|null} The package directory, or null when the app has none.
 */
function appPackageDir(name, context, keepLinks = false) {
	// Walked by hand: a package with an `exports` map need not export package.json.
	const fs = require('fs')
	for (let dir = path.resolve(context); ; dir = path.dirname(dir)) {
		const candidate = path.join(dir, 'node_modules', name)
		if (fs.existsSync(path.join(candidate, 'package.json'))) {
			return keepLinks ? candidate : fs.realpathSync(candidate)
		}
		if (path.dirname(dir) === dir) {
			return null
		}
	}
}

/**
 * A webpack plugin that resolves the library's imports of its bundled
 * `@nextcloud/dialogs` to the app's own copy when that copy is the same
 * release: every chunk file the library bundled exists in the app's
 * `dist/chunks` under the same (content-hashed) name.
 *
 * The library bundles dialogs so an app that aliases an older release keeps
 * building. An app on the same release then shipped the package twice in the
 * chunks every page loads: the toast chunk alone is ~280 KB minified, nearly
 * all of it the translations of every language (opencatalogi: once in its
 * main chunk, once in the shared nextcloud-vue chunk, 7 Dec 2026). A
 * different release is left alone.
 */
class SharedDialogsPlugin {
	/**
	 * @param {string} [bundled] The library's bundled copy (default: its dist).
	 * @param {string|null} [app] The app's copy (default: resolved from the compiler's context).
	 */
	constructor(bundled = BUNDLED_DIALOGS, app = null) {
		this.bundled = bundled
		this.app = app
	}

	/**
	 * The app's file for one file of the bundled copy, when the app holds the same release.
	 *
	 * @param {string} file An absolute path inside the bundled copy.
	 * @param {string} app The app's copy.
	 * @param {string} [bundled] The bundled copy's directory (default: the plugin's).
	 * @return {string|null} The app's file, or null to keep the bundled one.
	 */
	target(file, app, bundled = this.bundled) {
		const rel = path.relative(bundled, file).split(path.sep).join('/')
		if (rel === 'dist/index.js') {
			return path.join(app, 'dist', 'index.mjs')
		}
		if (/^dist\/chunks\/[^/]+\.js$/.test(rel)) {
			return path.join(app, rel)
		}
		return null
	}

	/**
	 * Whether the app's copy is the release the library bundled.
	 *
	 * @param {string} app The app's copy.
	 * @return {boolean}
	 */
	sameRelease(app) {
		const fs = require('fs')
		try {
			const chunks = fs.readdirSync(path.join(this.bundled, 'dist', 'chunks')).filter((name) => name.endsWith('.js'))
			return chunks.length > 0
				&& fs.existsSync(path.join(app, 'dist', 'index.mjs'))
				&& chunks.every((name) => fs.existsSync(path.join(app, 'dist', 'chunks', name)))
		} catch {
			return false
		}
	}

	/**
	 * @param {object} compiler The webpack compiler.
	 */
	apply(compiler) {
		// The app's own imports resolve through the same path form, so both share one module.
		const keepLinks = Boolean(compiler.options && compiler.options.resolve && compiler.options.resolve.symlinks === false)
		const app = this.app || appPackageDir('@nextcloud/dialogs', compiler.context || process.cwd(), keepLinks)
		if (!app || path.resolve(app) === path.resolve(this.bundled) || !this.sameRelease(app)) {
			return
		}
		const bundled = realPath(this.bundled)
		compiler.hooks.normalModuleFactory.tap('SharedDialogsPlugin', (factory) => {
			factory.hooks.beforeResolve.tap('SharedDialogsPlugin', (data) => {
				if (!data || typeof data.request !== 'string' || !data.request.startsWith('.') || !data.context
					|| !data.request.includes('node_modules/@nextcloud/dialogs/')) {
					return
				}
				// Real paths: an app may build with `resolve.symlinks: false` or link the library.
				const file = realPath(path.resolve(data.context, data.request))
				const target = file.startsWith(bundled + path.sep) ? this.target(file, app, bundled) : null
				if (target) {
					data.request = target
				}
			})
		})
	}
}

/**
 * Vue's compile-time feature flags and their production values, as
 * `@nextcloud/webpack-vue-config` defines them (each overridable through the
 * environment variable of the same name).
 */
const VUE_FEATURE_FLAGS = Object.freeze({
	__VUE_OPTIONS_API__: 'true',
	__VUE_PROD_DEVTOOLS__: 'false',
	__VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
})

/**
 * A webpack plugin that defines the Vue feature flags it was given.
 *
 * An app that replaces `config.plugins` wholesale (to avoid a second
 * VueLoaderPlugin) drops the base config's DefinePlugin with these flags.
 * Vue, pinia and vue-router then keep their devtools code in production,
 * because a guard on an undefined global cannot be tree-shaken: dossiq's main
 * bundle carried 21 such guards and `@vue/devtools-kit` (1,748,068 ->
 * 1,670,911 B once defined, 2 Dec 2026).
 */
class VueFeatureFlagsPlugin {
	/**
	 * @param {object} flags Flag name -> value.
	 */
	constructor(flags) {
		this.flags = flags
	}

	/**
	 * @param {object} compiler The webpack compiler.
	 */
	apply(compiler) {
		const { DefinePlugin } = compiler.webpack || require('webpack')
		new DefinePlugin(this.flags).apply(compiler)
	}
}

/**
 * The Vue feature flags no DefinePlugin in `plugins` defines yet, with their
 * values.
 *
 * @param {object[]} plugins The config's plugins.
 * @param {object} [env] Environment to read overrides from.
 * @return {object} Flag name -> value; empty when all are defined.
 */
function missingVueFeatureFlags(plugins, env = process.env) {
	const defined = new Set()
	for (const plugin of plugins) {
		if (plugin instanceof VueFeatureFlagsPlugin) {
			Object.keys(plugin.flags).forEach((name) => defined.add(name))
		} else if (plugin && plugin.definitions && typeof plugin.definitions === 'object') {
			Object.keys(plugin.definitions).forEach((name) => defined.add(name))
		}
	}
	const missing = {}
	for (const [name, fallback] of Object.entries(VUE_FEATURE_FLAGS)) {
		if (!defined.has(name)) {
			missing[name] = JSON.parse(env[name] ?? fallback)
		}
	}
	return missing
}

/**
 * Wrap a `splitChunks` `chunks` function so it also requires an initial
 * chunk: the app's own filter stays, async chunks are never taken.
 *
 * @param {function(object): boolean} select The app's chunk filter.
 * @return {function(object): boolean} The narrowed filter.
 */
function initialOnly(select) {
	const narrowed = (chunk) => Boolean(chunk && typeof chunk.canBeInitial === 'function' && chunk.canBeInitial()) && Boolean(select(chunk))
	narrowed.cnInitialOnly = true
	return select.cnInitialOnly ? select : narrowed
}

/**
 * Return a copy of a webpack config that keeps the library's lazy chunks lazy
 * and stops css-loader writing source maps into the JavaScript.
 *
 * THE PROBLEM
 * -----------
 * Measured on opencatalogi (25 Nov 2026, prod build): its shared chunk was
 * 15.3 MB and its main bundle 9.0 MB, minified. Two build settings did most
 * of that:
 *
 * 1. css-loader follows `devtool`, so with `devtool: 'source-map'` it embeds
 *    each stylesheet's map, `sourcesContent` included, in the JavaScript
 *    module style-loader runs. The library's 1.4 MB stylesheet shipped twice.
 * 2. A named `splitChunks` cache group with `chunks: 'all'` (the usual
 *    "shared nc-vue" group) also takes the modules of async chunks. Everything
 *    the library loads on demand (icon packs, charts, the code editor, maps,
 *    flow diagrams) moved into the chunk every page loads.
 *
 * THE FIX
 * -------
 * - every css-loader gets `sourceMap: false` (JavaScript maps are untouched);
 * - every cache group that would take async chunks (`chunks: 'all'`, set or
 *   inherited) gets `chunks: 'initial'`, so modules only an `import()` needs
 *   stay in their own chunk. A `chunks` FUNCTION (e.g. "every entry but
 *   one") keeps its filter and also requires an initial chunk: portaliq's
 *   filter of that kind put the library's async chunks into its shared chunk
 *   (14.95 -> 3.03 MB once narrowed, 27 Nov 2026). A group that sets
 *   `chunks: 'async'` is left alone.
 * - `@nextcloud/vue`'s index module is marked free of side effects. That
 *   package declares no `sideEffects`, so one `import { NcButton } from
 *   '@nextcloud/vue'` kept every component it lists, with emoji-mart, the date
 *   picker and the markdown stack: 2.2 MB minified for one button. The index
 *   only imports and re-exports, so webpack can link each name to its own
 *   module; each component's own modules and CSS keep their side effects.
 * - the app's `@nextcloud/l10n` imports resolve to the library's lean module
 *   (`LeanL10nPlugin`), which gives the same answers but runs DOMPurify only
 *   on translations that hold markup: a dossiq list page spent ~70 ms per
 *   load re-reading DOMPurify's configuration for plain labels. Skipped when
 *   the library's dist is not built (a source checkout).
 * - `@nextcloud/vue`'s NcSelect, NcSelectUsers and NcProgressBar read the
 *   body's `--default-clickable-area` / `--default-grid-baseline` once per
 *   page (`body-style-once-loader.js`). NcSelect read both in every setup():
 *   each read forces a full style recalculation during the first render,
 *   ~73 ms on a page with five selects.
 * - `@nextcloud/dialogs`' toast chunk, which every app that shows a toast
 *   bundles eagerly, carries the package's strings in all 37 languages
 *   (~290 KB minified): each language becomes its own chunk and the page
 *   loads only the reader's (`dialogs-l10n-loader.js`).
 * - Vue's compile-time feature flags (`__VUE_OPTIONS_API__`,
 *   `__VUE_PROD_DEVTOOLS__`, `__VUE_PROD_HYDRATION_MISMATCH_DETAILS__`) are
 *   defined when no DefinePlugin of the config defines them
 *   (`VueFeatureFlagsPlugin`): an app that replaces `config.plugins` wholesale
 *   loses the base config's definitions and ships Vue's devtools code.
 *
 * USAGE
 * -----
 * ```js
 * const { withLeanBundles } = require('@conduction/nextcloud-vue/webpack')
 * module.exports = withLeanBundles(webpackConfig)
 * ```
 * Apply it last, after the app has set its own rules and `optimization`.
 *
 * Does not mutate the input. Accepts the multi-compiler array form.
 *
 * @param {object|object[]} config A webpack config, or an array of them.
 * @return {object|object[]} A new config (or array of configs).
 *
 * @throws {TypeError} When `config` is not an object or array of objects.
 */
function withLeanBundles(config) {
	if (Array.isArray(config)) {
		return config.map((entry) => withLeanBundles(entry))
	}
	if (config === null || typeof config !== 'object') {
		throw new TypeError('withLeanBundles() expects a webpack config object or an array of them, got '
			+ (config === null ? 'null' : typeof config))
	}

	const out = { ...config }
	const rules = config.module && Array.isArray(config.module.rules) ? config.module.rules.map(withoutCssMaps) : []
	out.module = { ...(config.module || {}), rules: [...rules, { ...NEXTCLOUD_VUE_INDEX_RULE }, { ...NEXTCLOUD_VUE_BODY_STYLE_RULE, use: [...NEXTCLOUD_VUE_BODY_STYLE_RULE.use] }, { ...DIALOGS_L10N_RULE, use: [...DIALOGS_L10N_RULE.use] }] }

	if (require('fs').existsSync(LEAN_L10N) && !(config.plugins || []).some((plugin) => plugin instanceof LeanL10nPlugin)) {
		out.plugins = [...(config.plugins || []), new LeanL10nPlugin()]
	}

	if (require('fs').existsSync(BUNDLED_DIALOGS) && !(out.plugins || []).some((plugin) => plugin instanceof SharedDialogsPlugin)) {
		out.plugins = [...(out.plugins || []), new SharedDialogsPlugin()]
	}

	const flags = missingVueFeatureFlags(out.plugins || [])
	if (Object.keys(flags).length > 0) {
		out.plugins = [...(out.plugins || []), new VueFeatureFlagsPlugin(flags)]
	}

	const splitChunks = config.optimization && config.optimization.splitChunks
	if (splitChunks && typeof splitChunks === 'object') {
		const topAll = splitChunks.chunks === 'all'
		const narrowed = { ...splitChunks }
		if (topAll) {
			narrowed.chunks = 'initial'
		} else if (typeof splitChunks.chunks === 'function') {
			narrowed.chunks = initialOnly(splitChunks.chunks)
		}
		if (splitChunks.cacheGroups && typeof splitChunks.cacheGroups === 'object') {
			narrowed.cacheGroups = {}
			for (const [key, group] of Object.entries(splitChunks.cacheGroups)) {
				const isGroup = group !== null && typeof group === 'object' && !(group instanceof RegExp)
				const takesAll = isGroup && (group.chunks === 'all' || (group.chunks === undefined && topAll))
				if (takesAll) {
					narrowed.cacheGroups[key] = { ...group, chunks: 'initial' }
				} else if (isGroup && typeof group.chunks === 'function') {
					narrowed.cacheGroups[key] = { ...group, chunks: initialOnly(group.chunks) }
				} else {
					narrowed.cacheGroups[key] = group
				}
			}
		}
		out.optimization = { ...config.optimization, splitChunks: narrowed }
	}
	return out
}

/**
 * The library stylesheet file a webpack app should link: the file
 * `css/index.css` `@import`s (the sheet without the board-look block), or
 * `css/index.css` itself when it imports nothing.
 *
 * @param {function(string): string} [resolve] Resolves a module path (default: `require.resolve`).
 * @param {function(string): string} [read] Reads a file as UTF-8 (default: `fs.readFileSync`).
 * @return {string} The absolute path of the stylesheet.
 */
function libraryStylesheetSource(resolve = require.resolve, read = (file) => require('fs').readFileSync(file, 'utf8')) {
	const entry = resolve('@conduction/nextcloud-vue/css/index.css')
	const imported = /@import\s+(?:url\()?['"]([^'"]+)['"]/.exec(read(entry))
	return imported ? path.resolve(path.dirname(entry), imported[1]) : entry
}

/**
 * A webpack plugin that copies the library stylesheet next to the app's own
 * CSS, so the page LINKS it instead of a bundle inserting it as text.
 *
 * THE PROBLEM
 * -----------
 * `import '@conduction/nextcloud-vue/css/index.css'` in an entry makes
 * style-loader carry the ~1.1 MB sheet as a string in the JavaScript and
 * insert it on every page load: the bundle is that much bigger, and the browser
 * parses the CSS again on each load. A linked stylesheet stays parsed in the
 * browser's cache between loads. Measured on the sandbox reference stack
 * (27 Nov 2026): launchpad Workspace 884/848/854 -> 828/831/829 ms,
 * opencatalogi Search 1355/1478 -> 1260/1243 ms, pipelinq Sales
 * ~-150 ms, OpenRegister Registers first content 1420/1400 -> 1288/1296 ms.
 *
 * THE FIX
 * -------
 * 1. Add this plugin; it writes `css/nextcloud-vue.css` (git-ignore it).
 * 2. Link it on every page whose entry used to import the sheet, BEFORE the
 *    app's own style: `Util::addStyle('<appid>', 'nextcloud-vue')`.
 * 3. Drop `import '@conduction/nextcloud-vue/css/index.css'` from those entries.
 *
 * USAGE
 * -----
 * ```js
 * const { LibraryStylesheetCopy } = require('@conduction/nextcloud-vue/webpack')
 * webpackConfig.plugins.push(new LibraryStylesheetCopy())
 * ```
 *
 * @param {object} [options] Options.
 * @param {string} [options.to] Where to write, relative to the webpack
 *   `context` (the app root). Defaults to `css/nextcloud-vue.css`.
 * @param {string} [options.from] The stylesheet to copy. Defaults to
 *   {@link libraryStylesheetSource}().
 */
class LibraryStylesheetCopy {
	constructor(options = {}) {
		this.to = options.to || path.join('css', 'nextcloud-vue.css')
		this.from = options.from || null
	}

	apply(compiler) {
		compiler.hooks.afterEmit.tap('LibraryStylesheetCopy', () => {
			const fs = require('fs')
			const source = this.from || libraryStylesheetSource()
			const target = path.resolve(compiler.context || process.cwd(), this.to)
			fs.mkdirSync(path.dirname(target), { recursive: true })
			fs.copyFileSync(source, target)
		})
	}
}

module.exports = {
	AUTO_PUBLIC_PATH,
	DIALOGS_L10N_RULE,
	LeanL10nPlugin,
	LibraryStylesheetCopy,
	NEXTCLOUD_VUE_BODY_STYLE_RULE,
	NEXTCLOUD_VUE_INDEX_RULE,
	SharedDialogsPlugin,
	VUE_FEATURE_FLAGS,
	VueFeatureFlagsPlugin,
	appVersionDefine,
	libraryStylesheetSource,
	missingVueFeatureFlags,
	withLeanBundles,
	withPublicPath,
}
