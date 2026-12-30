import commonjs from '@rollup/plugin-commonjs'
import json from '@rollup/plugin-json'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import fs from 'fs'
import path from 'path'
import postcssImport from 'postcss-import'
import postcss from 'rollup-plugin-postcss'
import vue from 'rollup-plugin-vue'
import { fileURLToPath } from 'url'
import { trimEnglishCatalogue } from './rollup.l10n.mjs'
import { isLeanL10nRedirect, leanL10n } from './rollup.lean-l10n.mjs'
import { nextcloudVueDeepImports } from './rollup.nextcloud-vue-deep.mjs'
import { isSingletonExternal } from './rollup.singleton-externals.mjs'
import { installLibraryStyle, splitBoardLook } from './src/utils/libraryStyle.js'

// Scope ids hash the component's path AND source (rollup-plugin-vue's production
// mode reads BUILD, see its sfc.js). Path-only ids were the same in every
// version, so two apps' builds of one component on one page matched each
// other's elements and the older copy's rules overrode the newer one's.
process.env.BUILD = 'production'

// When this build was made: the order in which library-style.js lets the newest
// build's stylesheet win on a page holding several.
const BUILT_AT = new Date().toISOString()

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Write package.json's version into src/utils/libraryVersion.js, so a bug
 * report can name the library version an app was built with. Read at build
 * time, which runs after semantic-release has set the version.
 *
 * @return {object} The rollup plugin.
 */
function libraryVersionStamp() {
	const { version } = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'))
	return {
		name: 'library-version-stamp',
		transform(code, id) {
			if (!id.replace(/\\/g, '/').endsWith('/src/utils/libraryVersion.js')) {
				return null
			}
			return { code: code.replace('__CN_NEXTCLOUD_VUE_VERSION__', version), map: null }
		},
	}
}

/**
 * Ship Leaflet's marker/layer images alongside the extracted CSS.
 *
 * `CnMapWidget` statically imports `leaflet/dist/leaflet.css`, which postcss
 * inlines into the extracted CSS with relative `url(images/marker-icon.png)`
 * references. Those paths are resolved by a CONSUMER's bundler relative to the
 * CSS file that contains them — so `images/` must exist next to EVERY extracted
 * stylesheet we ship, not just the one at the `dist/` root. We emit two:
 * `dist/nextcloud-vue.css` (cjs) and `dist/esm/nextcloud-vue.css` (esm, imported
 * by the esm entry banner). Copying into `dist/images/` alone left the esm build
 * resolving `dist/esm/images/layers.png`, which does not exist — every consumer
 * bundling the esm entry died with `Module not found: Can't resolve
 * 'images/layers.png'` (openbuild, 2026-07-12). Copy into both.
 *
 * @return {import('rollup').Plugin} A rollup plugin copying Leaflet images.
 */
/**
 * Write down which third-party packages this build actually redistributes.
 *
 * ⚠️ THIS EXISTS BECAUSE A LICENCE CHECK WENT QUIET.
 *
 * `tests/packaging/subpath-exports.spec.js` sweeps every redistributed package
 * for a non-OSI licence. It found them by listing `dist/esm/node_modules/`,
 * which is where rollup used to leave vendored code — and when the gridstack
 * fix changed what stays external, that directory stopped existing. The sweep
 * then iterated an empty list and passed, which is the shape of every vacuous
 * green: third-party code is still shipped, and nothing checks its licence.
 *
 * A directory name is the wrong anchor for that question. The build knows
 * exactly which modules it pulled in, so it records them here rather than
 * leaving a test to infer it from a layout that is free to change. Sourcemaps
 * cannot answer it either — this build emits them with an empty `sources`.
 *
 * @return {object} The rollup plugin.
 */
function recordBundledPackages() {
	return {
		name: 'record-bundled-packages',
		generateBundle(options, bundle) {
			const names = new Set()

			for (const chunk of Object.values(bundle)) {
				for (const id of Object.keys(chunk.modules || {})) {
					const marker = id.lastIndexOf('node_modules/')
					if (marker < 0) {
						continue
					}

					const rest = id.slice(marker + 'node_modules/'.length).split('/')
					names.add(rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0])
				}
			}

			this.emitFile({
				type: 'asset',
				fileName: 'bundled-packages.json',
				source: JSON.stringify([...names].filter(Boolean).sort(), null, '\t') + '\n',
			})
		},
	}
}

/**
 * Emit `dist/esm/library-style.js`: the extracted stylesheet as a string and
 * the installer that puts it on the page once, the newest build winning
 * (src/utils/libraryStyle.js). Only for the ESM output, which is what the
 * apps bundle; the CJS build has no entry banner.
 *
 * @return {object} The rollup plugin.
 */
function libraryStyleModule() {
	return {
		name: 'library-style-module',
		generateBundle(options, bundle) {
			const sheet = Object.values(bundle).find((file) => file.type === 'asset' && file.fileName === 'nextcloud-vue.css')
			if (!sheet) {
				if (options.format !== 'es') {
					return
				}
				this.error('library-style-module: nextcloud-vue.css was not extracted, so there is nothing to install')
			}
			const css = typeof sheet.source === 'string' ? sheet.source : Buffer.from(sheet.source).toString('utf8')
			const parts = splitBoardLook(css)
			if (parts === null) {
				this.error('library-style-module: the board-look markers (css/look-board-sheet-start.css, -end.css) are missing from nextcloud-vue.css')
			}
			// What css/index.css hands the apps: the sheet without the board-look
			// block. Webpack drops the entry's bare library-style.js import, so an
			// app's own css/index.css import is where its library rules come from;
			// enableBoardLookStyle() adds the block from boardLookSheet.js only
			// where the board look is used.
			this.emitFile({ type: 'asset', fileName: 'nextcloud-vue.base.css', source: parts.base })
			const filled = fillBoardLookSheet(bundle, parts.board, BUILT_AT)
			if (options.format !== 'es') {
				return
			}
			if (!filled) {
				this.error('library-style-module: utils/boardLookSheet.js was not found to carry the board-look rules')
			}
			this.emitFile({
				type: 'asset',
				fileName: 'library-style.js',
				source: '// GENERATED by rollup.config.js (library-style-module). See src/utils/libraryStyle.js.\n'
					+ installLibraryStyle.toString() + '\n'
					+ 'installLibraryStyle(' + JSON.stringify(parts.base) + ', ' + JSON.stringify(BUILT_AT) + ', undefined, ' + JSON.stringify(parts.board) + ')\n',
			})
		},
	}
}

/**
 * Put the board-look rules into the emitted boardLookSheet module, in place of
 * its empty source values (`''.trim()`, src/utils/boardLookSheet.js).
 *
 * @param {object} bundle The rollup output bundle.
 * @param {string} board The board-look rules.
 * @param {string} built The build time.
 * @return {boolean} True when the module was found and filled.
 */
function fillBoardLookSheet(bundle, board, built) {
	let filled = false
	for (const file of Object.values(bundle)) {
		if (file.type !== 'chunk' || !/const BOARD_LOOK_CSS\$?\d* = ''\.trim\(\);/.test(file.code)) {
			continue
		}
		file.code = file.code
			.replace(/(const BOARD_LOOK_CSS\$?\d* = )''\.trim\(\);/, (all, head) => head + JSON.stringify(board) + ';')
			.replace(/(const BOARD_LOOK_BUILT\$?\d* = )''\.trim\(\);/, (all, head) => head + JSON.stringify(built) + ';')
		filled = true
	}
	return filled
}

function copyLeafletImages() {
	return {
		name: 'copy-leaflet-images',
		writeBundle() {
			const srcDir = path.resolve(__dirname, 'node_modules/leaflet/dist/images')
			if (!fs.existsSync(srcDir)) {
				return
			}
			// One copy per extracted stylesheet location.
			const outDirs = [
				path.resolve(__dirname, 'dist/images'),
				path.resolve(__dirname, 'dist/esm/images'),
			]
			for (const outDir of outDirs) {
				fs.mkdirSync(outDir, { recursive: true })
				for (const file of fs.readdirSync(srcDir)) {
					fs.copyFileSync(path.join(srcDir, file), path.join(outDir, file))
				}
			}
		},
	}
}

/**
 * Unwrap a `:deep( … )` token, honouring nested parens (e.g. `:deep(.x:not(.y))`).
 *
 * @param {string} selector A CSS selector (or selector list) string.
 * @return {string} The selector with every `:deep(X)` replaced by `X`.
 */
function unwrapDeepSelector(selector) {
	let out = ''
	for (let i = 0; i < selector.length;) {
		if (selector.startsWith(':deep(', i)) {
			i += 6
			let depth = 1
			let inner = ''
			while (i < selector.length && depth > 0) {
				const ch = selector[i]
				if (ch === '(') {
					depth++
				} else if (ch === ')' && --depth === 0) {
					i++
					break
				}
				inner += ch
				i++
			}
			out += unwrapDeepSelector(inner).trim()
		} else {
			out += selector[i++]
		}
	}
	return out
}

/**
 * PostCSS plugin that lowers Vue's `:deep(X)` SFC syntax to plain CSS `X`.
 *
 * rollup-plugin-vue (Vue 2) scopes the outer selector with `[data-v-*]` but only
 * lowers the legacy deep combinators (`::v-deep` / `>>>` / `/deep/`); it passes the
 * modern `:deep(...)` form through untouched. The library authors scoped styles
 * exclusively with `:deep(...)`, so without this every such rule ships as invalid
 * CSS and the browser drops it (e.g. the CnBuildiqEditButton orange accent).
 * Since the outer compound is already scoped, unwrapping `:deep(.btn)` → `.btn`
 * yields the correct `… [data-v-*] .btn` descendant selector.
 */
function unwrapVueDeep() {
	return {
		postcssPlugin: 'unwrap-vue-deep',
		Rule(rule) {
			if (rule.selector.includes(':deep(')) {
				rule.selector = unwrapDeepSelector(rule.selector)
			}
		},
	}
}
unwrapVueDeep.postcss = true

/**
 * Anchor every SFC's default export to a module-LOCAL binding.
 *
 * `rollup-plugin-vue` emits an SFC as three modules under `preserveModules`:
 *
 *   Foo.vue2.js  the script object      Foo.vue3.js  the render function
 *   Foo.vue.js   `import script from './Foo.vue2.js'
 *                 import { render } from './Foo.vue3.js'
 *                 script.render = render
 *                 export default script`            ← wiring, by MUTATION
 *
 * Because `export default script` re-exports an IMPORTED binding, Rollup
 * resolves the export straight through to `Foo.vue2.js` and rewrites every
 * importer (including `dist/esm/index.js`) as:
 *
 *   import './Foo.vue.js'                                 // side effect only
 *   export { default as Foo } from './Foo.vue2.js'        // the real binding
 *
 * That shape is fatal in a webpack consumer. `dist/esm/index.js` is not (and
 * must not be) flagged side-effectful, so webpack's SideEffectsFlagPlugin
 * redirects `import { Foo } from '@conduction/nextcloud-vue'` directly at
 * `Foo.vue2.js` and then drops the barrel entirely — and the barrel was the
 * ONLY thing importing `Foo.vue.js`. The consumer receives the script object
 * with NO render function. Vue 3 production silently renders a comment node:
 * `#content` becomes `<!---->`, `__vue_app__` exists, zero console errors.
 * (Live 2026-07-27: openbuild's root IS `CnAppRoot`, so the whole app was
 * blank. Components a parent component pulls in via its own `.vue.js` import
 * were unaffected, which is why the failure looked arbitrary.)
 *
 * `sideEffects` globs cannot fix this — flagging the `.vue.js` wrappers only
 * stops webpack shaking such a module once it is IN the graph; here nothing
 * imports it at all. Flagging the barrel itself would work but forces every
 * consumer to bundle all 335 components (measured: 13.9MB to 18.4MB, unminified).
 *
 * So fix the emit shape instead: assign the wired script to a local `const`
 * and export THAT. The exported binding now lives in `Foo.vue.js`, so neither
 * Rollup nor webpack can resolve past it — `import { Foo } from '…'` reaches
 * the module that performs `script.render = render`, by construction, with no
 * dependence on bundler side-effect heuristics.
 *
 * @return {import('rollup').Plugin} A rollup plugin localising SFC default exports.
 */
function anchorSfcDefaultExport() {
	// Matches ONLY rollup-plugin-vue's own generated trailer.
	const DEFAULT_EXPORT = /(^|\n)export default script(?=\n|$)/
	return {
		name: 'anchor-sfc-default-export',
		transform(code, id) {
			// The SFC "main" module has no `?vue&type=…` query; the script /
			// template / style sub-blocks do, and must be left alone.
			const [filename, query] = id.split('?')
			if (query !== undefined || !filename.endsWith('.vue')) {
				return null
			}
			if (!DEFAULT_EXPORT.test(code)) {
				return null
			}
			return {
				code: code.replace(
					DEFAULT_EXPORT,
					'$1const __sfc_main = script\nexport { __sfc_main as default }',
				),
				// rollup-plugin-vue already emits an empty mapping for this
				// generated wrapper; keep it empty rather than claim a bogus one.
				map: { mappings: '' },
			}
		},
	}
}

const libraryConfig = {
	input: 'src/index.js',
	output: [
		{
			// Chunked ESM output (per bundle-tree-shaking-and-code-splitting):
			// `dir` + `preserveModules` (instead of a single `file` with
			// `inlineDynamicImports: true`) lets Rollup emit one chunk per
			// source module and keep the library's existing `import()` call
			// sites (CnObjectListWidget.vue, CnChartWidget.vue,
			// resolveManifestSentinels.js) as real async chunks, so a
			// consumer bundler's `usedExports` analysis can drop chunks the
			// consumer never imports instead of pulling in one indivisible
			// 9.9MB file.
			dir: 'dist/esm',
			format: 'es',
			preserveModules: true,
			preserveModulesRoot: 'src',
			// The catalogues in l10n/ sit outside `src`, so their path follows
			// the common root of every input. In a checkout whose node_modules
			// resolves elsewhere (a git worktree with a linked node_modules)
			// that root moves up and the catalogues land under
			// dist/esm/<checkout>/l10n/. Pin them to dist/esm/l10n/, where
			// consumers import them from.
			entryFileNames: (chunk) => {
				const id = chunk.facadeModuleId || ''
				const match = id.includes('node_modules') ? null : id.match(/[\\/]l10n[\\/]([^\\/]+\.json)$/)
				return match ? `l10n/${match[1]}.js` : '[name].js'
			},
			sourcemap: true,
			// Only the entry chunk needs to pull in the extracted CSS —
			// `banner` runs per emitted chunk under preserveModules, and a
			// plain string banner would emit `import './nextcloud-vue.css'`
			// (a path relative to `dist/esm/nextcloud-vue.css`) from every
			// chunk, which resolves incorrectly for chunks nested in
			// subdirectories (e.g. `dist/esm/components/CnFoo/CnFoo.js`).
			// The entry installs the stylesheet through library-style.js: once
			// per page, the newest build wins (src/utils/libraryStyle.js).
			// `nextcloud-vue.css` is still emitted for apps that import the file.
			banner: (chunk) => (chunk.isEntry ? "import './library-style.js';" : ''),
		},
		{
			file: 'dist/nextcloud-vue.cjs.js',
			format: 'cjs',
			sourcemap: true,
			// CJS keeps single-file inlining — CJS has no standard
			// dynamic-chunk-loading convention and no fleet consumer builds
			// against this entry (all use webpack + the ESM `module` field).
			inlineDynamicImports: true,
		},
	],
	// `external` is a FUNCTION (not the usual string/regex array) because the
	// library's own l10n imports are redirected first. Every @nextcloud/*
	// package stays external, @nextcloud/dialogs and
	// @nextcloud/password-confirmation included (perf-dialogs-alias-1222,
	// Ruben 22 Dec 2026): bundling them shipped a second ~570 KB copy beside
	// the app's own in every consumer. Every fleet app is on dialogs >= 7
	// (spawnDialog exists since 6), and password-confirmation 6 no longer
	// imports dialogs, so the reason they were bundled is gone.
	external: (id, importer) => {
		// The library's own l10n imports go to src/utils/leanL10n.js (rollup.lean-l10n.mjs).
		if (isLeanL10nRedirect(id, importer)) {
			return false
		}
		return (
			id === 'vue'
			|| id === 'pinia'
			// Optional @mdi/js pack (loaded only by CnIconPicker's enriched MDI
			// source) — kept external so it stays lazy at the consumer and the
			// library ships no icon pack.
			|| id === '@mdi/js' || id.startsWith('@mdi/js/')
			// All other @nextcloud/* packages resolve at consumer build time.
			|| /^@nextcloud\//.test(id)
			|| /^vue-material-design-icons\//.test(id)
			// The Toast UI WYSIWYG editor (loaded only in CnMarkdownEditor's
			// `mode: 'wysiwyg'`) — kept external so it stays lazy at the consumer.
			|| /^@toast-ui\//.test(id)
			// Peer dependencies that must resolve to the CONSUMER's copy, never
			// ours. The list and the full rationale for each package now live in
			// rollup.singleton-externals.mjs, shared with rollup.config.vue3.mjs —
			// this rule existed only here, was never copied to that config, and the
			// divergence shipped four vendored peers for months. One list means
			// neither config can be the one that forgot.
			// scripts/check-bundled-peers.mjs asserts the outcome on the built dist.
			|| isSingletonExternal(id)
		)
	},
	plugins: [
		leanL10n(),
		copyLeafletImages(),
		recordBundledPackages(),
		{
			name: 'resolve-apexcharts',
			resolveId(source) {
				if (source === 'apexcharts/dist/apexcharts.min') {
					return path.resolve(__dirname, 'node_modules/apexcharts/dist/apexcharts.min.js')
				}
				return null
			},
		},
		{
			// vue-demi (pulled in by vue-codemirror6 via CnJsonViewer, and by
			// @vueuse) resolves to its ESM entry `lib/index.mjs`, which does an
			// unguarded `import Vue from 'vue'; Vue.util.warn`. Two failure modes
			// stem from vue-demi's version-switch shipping the wrong variant in a
			// nested copy:
			//   1. The Vue-2.6 variant lacks `defineComponent`, so vue-codemirror6's
			//      `mG.defineComponent(...)` crashes at mount ("defineComponent is
			//      not a function").
			//   2. The `.cjs` re-exports Vue's named exports via a RUNTIME
			//      `Object.keys(require('vue'))` loop, which drops `defineComponent`
			//      when the external `vue` is provided as a bare constructor.
			// Since this library now targets Vue 3, pin every `vue-demi` copy to
			// its `lib/v3/index.mjs` variant — it does `import * as Vue from 'vue'`
			// and statically re-exports Vue 3's named exports (`defineComponent`
			// and friends), so a consumer bundling this dist gets a real
			// `defineComponent` regardless of its own vue interop shape. Pinning
			// the v2.7 variant here (a leftover from the Vue-2 line) is what made
			// the published dist crash at mount with "Cannot read properties of
			// undefined (reading 'defineComponent')" inside a Vue-3 consumer.
			// Falls back to the resolved id when the v3 variant is absent.
			name: 'resolve-vue-demi-v3',
			async resolveId(source, importer, options) {
				if (source !== 'vue-demi') {
					return null
				}
				const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
				if (!resolved || resolved.external) {
					return resolved
				}
				// e.g. .../vue-demi/lib/index.mjs → .../vue-demi/lib/v3/index.mjs
				const v3 = resolved.id.replace(/lib[/\\]index\.(mjs|cjs|js)$/, 'lib/v3/index.mjs')
				return (v3 !== resolved.id && fs.existsSync(v3)) ? { ...resolved, id: v3 } : resolved
			},
		},
		// Template comments would otherwise ship as comment nodes in every consumer's DOM.
		vue({ css: false, compilerOptions: { comments: false } }),
		// MUST come after vue() — it rewrites that plugin's generated trailer.
		anchorSfcDefaultExport(),
		postcss({ extract: 'nextcloud-vue.css', minimize: true, plugins: [postcssImport(), unwrapVueDeep()] }),
		trimEnglishCatalogue(),
		libraryVersionStamp(),
		json(),
		nodeResolve({ extensions: ['.mjs', '.js', '.json', '.node'] }),
		// `esmExternals: ['vue']` makes the commonjs plugin treat the external
		// `vue` as an ES module: a bundled CJS dependency's `require('vue')`
		// (notably vuedraggable's `Object(L.defineComponent)(...)`) is wired via
		// `import * as L from 'vue'` + namespace access, so `L.defineComponent`
		// resolves to Vue 3's real export in a consumer. Without it the CJS
		// default-interop left `L` undefined → "Cannot read properties of
		// undefined (reading 'defineComponent')" crash in a Vue-3 consumer.
		commonjs({ esmExternals: ['vue'] }),
		// After postcss(), whose generateBundle emits the stylesheet this reads.
		libraryStyleModule(),
		// Per-component @nextcloud/vue imports, so an app keeps only the Nc* it uses.
		nextcloudVueDeepImports(),
	],
}

/**
 * The frame side of sandboxed-code-frame (design D7): two scripts without
 * imports that a host inlines into the documents it serves for a code frame
 * and for the expression evaluator. Each source imports nothing, so the IIFE
 * is the file as written.
 */
const codeFrameRuntimes = [
	['src/codeFrame/frameRuntime.js', 'dist/code-frame/frame-runtime.js'],
	['src/codeFrame/evaluatorRuntime.js', 'dist/code-frame/evaluator-runtime.js'],
].map(([input, file]) => ({
	input,
	output: { file, format: 'iife', name: 'CnCodeFrameRuntime', sourcemap: false },
	external: () => false,
}))

export default [libraryConfig, ...codeFrameRuntimes]
