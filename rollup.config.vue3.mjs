import commonjs from '@rollup/plugin-commonjs'
import json from '@rollup/plugin-json'
import { nodeResolve } from '@rollup/plugin-node-resolve'
/**
 * Vue 3 build for @conduction/nextcloud-vue (ADR-066, openspec vue-3-migration).
 *
 * A faithful swap of rollup.config.js (the Vue 2 build) with the four documented
 * Vue-3 deltas applied (see BUILD-VUE3.md for the table + evidence):
 *   1. rollup-plugin-vue  →  @vitejs/plugin-vue
 *   2. vue({ css:false })  →  compat compiler flags (MODE 2 + COMPILER_FILTERS)
 *      — NOT optional: plain Vue 3 SILENTLY mis-compiles `.sync` (drops the
 *        update handler) and `{{x|f}}` (parses `|` as bitwise-OR). Proven with
 *        @vue/compiler-sfc 3.5.29. The compat flags keep the un-migrated 329
 *        components correct until each site is rewritten (openspec tasks 2.2/2.6),
 *        after which these flags come off.
 *   3. drop `resolve-vue-demi-v27` — vue-demi resolves its v3 variant on Vue 3.
 *   4. drop `unwrapVueDeep()` — the Vue 3 SFC compiler lowers `:deep()` natively.
 *
 * STATUS: validated at the component level — CnGraphCanvas builds + runs on Vue 3
 * (browser-verified), and the compat compiler was proven to preserve `.sync`/
 * filter semantics. NOT yet run against the full 329-component lib; that needs
 * the Vue 3 dep install (see BUILD-VUE3.md "Getting a build running") and is the
 * next step. Everything not listed as a delta is copied verbatim from
 * rollup.config.js and keeps its behaviour (external function, chunked-ESM
 * preserveModules output, leaflet image copy, apexcharts resolve).
 */
import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import path from 'path'
import postcssImport from 'postcss-import'
import postcss from 'rollup-plugin-postcss'
import { fileURLToPath } from 'url'
import { trimEnglishCatalogue } from './rollup.l10n.mjs'
import { isLeanL10nRedirect, leanL10n } from './rollup.lean-l10n.mjs'
import { nextcloudVueDeepImports } from './rollup.nextcloud-vue-deep.mjs'
import { isSingletonExternal } from './rollup.singleton-externals.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Vue 2-only image-copy + apexcharts resolve are unchanged; import them from a
// shared module in the real port. Inlined minimally here for the scaffold.
function copyLeafletImages() {
	// Ported verbatim from rollup.config.js (Vue 2 build). Without this the
	// extracted leaflet CSS references `images/{layers,marker-icon,...}.png`
	// that ship nowhere in the published dist, so every consumer that bundles
	// the lib's CSS fails to resolve them (the 2026-07-12 openbuild esm-consumer
	// fix). Copy into BOTH dist/images (cjs stylesheet) and dist/esm/images
	// (chunked-ESM stylesheet).
	return {
		name: 'copy-leaflet-images',
		writeBundle() {
			const srcDir = path.resolve(__dirname, 'node_modules/leaflet/dist/images')
			if (!fs.existsSync(srcDir)) {
				return
			}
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

export default {
	input: 'src/index.js',
	output: [
		{
			dir: 'dist/esm',
			format: 'es',
			preserveModules: true,
			preserveModulesRoot: 'src',
			sourcemap: true,
			banner: (chunk) => (chunk.isEntry ? "import './nextcloud-vue.css';" : ''),
		},
		{
			file: 'dist/nextcloud-vue.cjs.js',
			format: 'cjs',
			sourcemap: true,
			inlineDynamicImports: true,
		},
	],
	// Verbatim from rollup.config.js — bundle password-confirmation + dialogs,
	// keep everything else external. On the v9 rebase (openspec task 4) the
	// pinned dialogs/password-confirmation combo must be re-verified on the NC
	// Vue-3 stack, and `@nextcloud/vue` stays external at ^9.
	external: (id, importer) => {
		// The library's own l10n imports go to src/utils/leanL10n.js (rollup.lean-l10n.mjs).
		if (isLeanL10nRedirect(id, importer)) {
			return false
		}
		if (/^@nextcloud\/(password-confirmation|dialogs)(\/|$)/.test(id)) {
			return false
		}
		return (
			id === 'vue'
			|| id === '@vue/compat'
			|| id === 'pinia'
			|| id === '@mdi/js' || id.startsWith('@mdi/js/')
			|| /^@nextcloud\//.test(id)
			|| /^vue-material-design-icons\//.test(id)
			|| /^@toast-ui\//.test(id)
			// Peer dependencies that must resolve to the CONSUMER's copy, never
			// ours. This config used to omit them and shipped four vendored peers
			// (dexie, dompurify, marked, @vueuse/core) for months, because the rule
			// lived as a hand-written list in rollup.config.js only. Both configs
			// now share one list so neither can be the one that forgot; the full
			// incident and the reason each package qualifies are documented there.
			// scripts/check-bundled-peers.mjs asserts the outcome on the built dist.
			|| isSingletonExternal(id)
		)
	},
	plugins: [
		leanL10n(),
		copyLeafletImages(),
		{
			name: 'resolve-apexcharts',
			resolveId(source) {
				if (source === 'apexcharts/dist/apexcharts.min') {
					return path.resolve(__dirname, 'node_modules/apexcharts/dist/apexcharts.min.js')
				}
				return null
			},
		},
		// PURE VUE 3 (ADR-066 task 6.1 — @vue/compat removed): no compat compiler
		// flags. The whole lib is compat-construct-free (v-model, no .sync/filters/
		// $set/$listeners/Vue.extend); the compile sweep passes 332/332 with no
		// compatConfig, so the published dist is plain Vue 3.
		// Template comments would otherwise ship as comment nodes in every consumer's DOM.
		vue({ template: { compilerOptions: { comments: false } } }),
		// DELTA 5 (openspec task 1.3): strip Vue Styleguidist <docs> custom blocks.
		// @vitejs/plugin-vue emits them as modules whose raw prose isn't JS, which
		// rollup can't parse. rollup-plugin-vue (Vue 2) silently ignored them.
		{
			name: 'empty-vue-docs-blocks',
			transform(code, id) {
				if (id.includes('vue&type=docs')) {
					return { code: 'export default {}', map: null }
				}
				return null
			},
		},
		// DELTA 4: no unwrapVueDeep — Vue 3 SFC compiler handles :deep() natively.
		postcss({ extract: 'nextcloud-vue.css', plugins: [postcssImport()] }),
		trimEnglishCatalogue(),
		json(),
		nodeResolve({ extensions: ['.mjs', '.js', '.json', '.node'] }),
		// `esmExternals` MUST list 'vue'. Without it the plugin assumes every
		// external is CommonJS and renders a CJS dep's `require('vue')` as a
		// DEFAULT import — but Vue 3's ESM build has no default export, so the
		// binding is `undefined` at runtime. vuedraggable's UMD bundle is such a
		// dep (pulled in by CnMenuTreeNode → CnEditMenuModal → CnPageRenderer →
		// index.js, so it loads for every consumer): it crashed the host app with
		// "Cannot read properties of undefined (reading 'defineComponent')", after
		// a build-time warning that webpack reports as only a warning.
		// Naming 'vue' here makes it a namespace import instead, which is what a
		// UMD factory expecting the Vue global actually wants.
		commonjs({ esmExternals: (id) => id === 'vue' || id === '@vue/compat' }),
		// Per-component @nextcloud/vue imports, so an app keeps only the Nc* it uses.
		nextcloudVueDeepImports(),
	],
}
