/*
 * "A worker process has failed to exit gracefully" — READ THIS BEFORE CHASING IT.
 *
 * A full local run on a many-core machine ends with:
 *
 *   A worker process has failed to exit gracefully and has been force exited.
 *   This is likely caused by tests leaking due to improper teardown.
 *
 * It is NOT a leaking test. Measured on a 14-core machine over
 * `tests/components` (352 suites), each run repeated:
 *
 *   --maxWorkers=1,2,4,6,8   no warning
 *   --maxWorkers=10,12       warning, every run
 *   default (13 workers)     warning, every run (3 of 3)
 *
 * The threshold sits between 8 and 10 CONCURRENT workers, and it is total
 * concurrency rather than per-worker load: 8 workers carry MORE suites each
 * and stay clean. It is jsdom environments contending, so a worker misses
 * jest's exit grace period and is force-killed after its tests have already
 * passed.
 *
 * CI sees it rarely, not never: the uncapped `Frontend Tests (unit)` job, with
 * 3 workers on a 4-vCPU runner, printed it once on nextcloud-vue#2405. So the
 * threshold is where it becomes the rule, not a line below which it cannot
 * happen.
 *
 * `--detectOpenHandles` cannot help here and will mislead you: it implies
 * `--runInBand`, so it removes the workers whose exit is the entire symptom.
 * It reports no open handles across all 352 suites.
 *
 * WHAT IT COSTS. Nothing to correctness — every test passes and the exit code
 * is 0. It can perturb scheduling enough to surface an order-dependent flake,
 * and that DID become common: four click-based specs failed one per full run
 * (CnIconPicker, CnWidgetWrapper, CnDataTableSort, CnDataTable), each passing
 * in isolation and on a re-run of the same tree.
 *
 * The lead this note named was the right one, and it has now been pulled:
 * `tests/setup.js` calls Vue Test Utils' `enableAutoUnmount(afterEach)`, so a
 * mounted component no longer outlives the test that mounted it. 361 specs
 * mount and only 81 unmounted. Measured over six consecutive full runs before
 * and after; see that file for the reasoning.
 *
 * WORKERS AND MEMORY. A worker grows about 5 MB per test file and never gives
 * it back (1.9 GB after ~86 files, 3.2 GB after ~297, measured on 16 cores).
 * Uncapped, a full run on 16 cores starts 15 workers of ~200 files each, about
 * 40 GB together: on a 28 GB machine it swaps and the desktop freezes. So a
 * worker is restarted once it passes `workerIdleMemoryLimit` after a file, and
 * a local run takes half the cores but never more than 8 workers, the
 * concurrency the warning above stays away under, whatever the core count.
 *
 * CI is not capped. When `CI` is set (GitHub Actions always sets it, a desktop
 * does not), `maxWorkers` is left to Jest's default of cores - 1. A runner has
 * 4 vCPU, and capping it at 2 workers instead of 3 made the unit job ~17%
 * slower (285.6 s to 334.5 s). `CI=true npx jest` runs uncapped locally too.
 */
const os = require('os')

const onCi = Boolean(process.env.CI) && process.env.CI !== 'false'
const cores = os.availableParallelism ? os.availableParallelism() : os.cpus().length

// `@nextcloud/l10n` 4.x ships ESM only (an `import` condition, no `require`), so
// jest's CommonJS resolver cannot find it. On 4.x the entry is mapped by path and
// transformed by babel (`@nextcloud` is already outside transformIgnorePatterns).
const l10nPackage = require('path').join(__dirname, 'node_modules/@nextcloud/l10n/package.json')
const l10nMajor = require('fs').existsSync(l10nPackage)
	? parseInt(JSON.parse(require('fs').readFileSync(l10nPackage, 'utf8')).version, 10)
	: 0
const l10nMapping = l10nMajor >= 4
	? {
			'^@nextcloud/l10n$': '<rootDir>/node_modules/@nextcloud/l10n/dist/index.js',
			'^@nextcloud/l10n/gettext$': '<rootDir>/node_modules/@nextcloud/l10n/dist/gettext.js',
		}
	: {}

module.exports = {
	...(onCi ? {} : { maxWorkers: Math.max(1, Math.min(8, Math.floor(cores / 2))) }),
	workerIdleMemoryLimit: '1GB',
	// Rebuilds the gitignored compiled manifest validator when it is missing or
	// stale. `pretest` already does this for `npm test`, but not for `npx jest`,
	// `--watch`, or an IDE runner — and without it `tests/schemas/*` fails for
	// reasons that have nothing to do with the code under test.
	globalSetup: '<rootDir>/tests/globalSetup.js',
	testEnvironment: 'jsdom',
	moduleFileExtensions: ['js', 'vue', 'json'],
	transform: {
		'^.+\\.js$': 'babel-jest',
		// `.mjs` too: several packages now ship ESM-only entry points reached
		// through an `exports` map (pinia >= 4 pulls in `nostics`, whose only
		// entry is `dist/index.mjs`). Without a transform for the extension the
		// suite dies at `require('pinia')` in tests/setup.js — a whole-suite
		// failure caused by nothing in this repository. NOT added to
		// `moduleFileExtensions`: these files are resolved with an explicit
		// extension, and changing the resolution order would be a much larger
		// blast radius than transforming them.
		'^.+\\.mjs$': 'babel-jest',
		'^.+\\.vue$': '@vue/vue3-jest',
	},
	transformIgnorePatterns: [
		// pinia >= 4 pulls `@vue/devtools-api` 8, whose CJS entry requires
		// `@vue/devtools-kit`, which is ESM-only and in turn pulls
		// `perfect-debounce`, `birpc` and `hookable`. Without these listed the
		// whole suite dies at `require('pinia')` in tests/setup.js with
		// `SyntaxError: Unexpected token 'export'` the moment a consumer's pinia
		// major moves. `nostics` is the same story from an earlier pinia bump.
		// Listed so the peer range this package advertises stays actually
		// runnable here. `marked` is the same story: from 16 on it ships ESM
		// only (`lib/marked.esm.js`), so the markdown suites fail to load
		// against the marked 18 the fleet installs unless it is transformed.
		// `gridstack` ships ESM; `import 'gridstack'` stays on the mock below,
		// while a spec that imports `gridstack/dist/...` runs the real engine.
		'/node_modules/(?!(@nextcloud|@vueuse|vue-material-design-icons|pinia|nostics|@vue/devtools-api|@vue/devtools-kit|@vue/devtools-shared|perfect-debounce|birpc|hookable|vue-codemirror6|codemirror|@codemirror|@ckpack|marked|gridstack)/)',
	],
	moduleNameMapper: {
		...l10nMapping,
		// pinia >= 4 loads @vue/devtools-api, which registers a devtools backend
		// and leaves a handle open. Jest then exits non-zero on "A worker process
		// has failed to exit gracefully" with every test passing. Devtools have
		// nothing to assert in a unit test, so they are stubbed out.
		'^@vue/devtools-api$': '<rootDir>/tests/mocks/vue-devtools-api.js',
		'^@/(.*)$': '<rootDir>/src/$1',
		// The library catalogues load as one lazy chunk per language; the tests get
		// them all at once, so a Dutch render right after registerTranslations() stays sync.
		'^\\./loaders\\.js$': '<rootDir>/tests/__mocks__/l10nLoadersSync.js',
		// VTU v2 silently ignores v1's top-level stubs/provide/mocks. This
		// adapter hoists them into `global` so ~100 legacy specs keep the
		// isolation they were written with. See the file's docblock.
		'^@vue/test-utils$': '<rootDir>/tests/support/vueTestUtilsCompat.js',
		// Vue 3 keeps `currentRenderingInstance` / `currentInstance` in module
		// scope, so the second copy of Vue that `jest.isolateModules()` creates
		// breaks `resolveComponent()`, `inject()` and `getCurrentInstance()`
		// across the copy boundary — silently. Pin `vue` to one instance for
		// the whole worker. See the file's docblock.
		'^vue$': '<rootDir>/tests/support/vueSingleton.js',
		'\\.(css)$': 'jest-transform-stub',
		'^@toast-ui/editor$': '<rootDir>/tests/__mocks__/toast-ui-editor.js',
		'^@mdi/js(/commonjs/mdi\\.js)?$': '<rootDir>/tests/__mocks__/mdi-js.js',
		'^vue-codemirror6$': '<rootDir>/tests/__mocks__/vue-codemirror6.js',
		'^@codemirror/lang-json$': '<rootDir>/tests/__mocks__/codemirror-lang-json.js',
		'^@codemirror/lang-xml$': '<rootDir>/tests/__mocks__/codemirror-lang-xml.js',
		'^@codemirror/lang-html$': '<rootDir>/tests/__mocks__/codemirror-lang-html.js',
		'^@nextcloud/vue$': '<rootDir>/tests/__mocks__/nextcloud-vue.js',
		// Components loaded on demand by their own path.
		'^@nextcloud/vue/components/NcDateTimePicker$': '<rootDir>/tests/__mocks__/nextcloud-vue-component.js',
		'^@nextcloud/vue/components/NcRichText$': '<rootDir>/tests/__mocks__/nextcloud-vue-rich-text.js',
		'^@nextcloud/vue/components/NcRichContenteditable$': '<rootDir>/tests/__mocks__/nextcloud-vue-rich-contenteditable.js',
		'^@nextcloud/axios$': '<rootDir>/tests/__mocks__/nextcloud-axios.js',
		// `@nextcloud/files` 4.x ships ESM only, with an `import` condition and
		// no `require`, so jest's CommonJS resolver cannot load it. The mock
		// is the small surface CnFilesBrowser uses (see the file for the
		// globals a test sets to feed it).
		'^@nextcloud/files$': '<rootDir>/tests/__mocks__/nextcloud-files.js',
		'^@nextcloud/files/dav$': '<rootDir>/tests/__mocks__/nextcloud-files-dav.js',
		'^@nextcloud/password-confirmation$': '<rootDir>/tests/__mocks__/nextcloud-password-confirmation.js',
		'^@microsoft/fetch-event-source$': '<rootDir>/tests/__mocks__/fetch-event-source.js',
		'^@nextcloud/notify_push$': '<rootDir>/tests/__mocks__/nextcloud-notify-push.js',
		// `@nextcloud/dialogs`' CJS build requires the ESM-only `@nextcloud/paths`
		// (no `require` export condition) — Jest can't resolve it. Stub the two
		// toast helpers actually used in src/ so any test pulling in the full
		// library barrel (src/index.js → CnAdminSettingsShell → dialogs) works.
		'^@nextcloud/dialogs$': '<rootDir>/tests/__mocks__/nextcloud-dialogs.js',
		'^@vueuse/core$': '<rootDir>/tests/__mocks__/vueuse-core.js',
		// Global vue-apexcharts stub — the real module's apexcharts renderer
		// throws in jsdom, and specs that import CnChartWidget transitively
		// without a local mock used to leak the real module into the worker
		// (order-dependent full-suite failures). See the mock file's docblock.
		// Both names are mapped: the Vue-3 line imports `vue3-apexcharts`,
		// while `vue-apexcharts` (Vue 2) may still arrive transitively. Missing
		// the vue3 name let the REAL renderer load and throw in jsdom
		// ("reading 'filter'" / "querySelectorAll"), which is what the stub
		// exists to prevent.
		'^vue-apexcharts$': '<rootDir>/tests/__mocks__/vue-apexcharts.js',
		'^vue3-apexcharts$': '<rootDir>/tests/__mocks__/vue-apexcharts.js',
		'^gridstack$': '<rootDir>/tests/__mocks__/gridstack.js',
		'^gridstack/dist/gridstack\\.min\\.css$': 'jest-transform-stub',
	},
	testMatch: [
		'<rootDir>/tests/**/*.spec.js',
		'<rootDir>/tests/**/*.test.js',
		'<rootDir>/src/**/__tests__/**/*.spec.js',
		'<rootDir>/src/**/__tests__/**/*.test.js',
	],
	// `tests/a11y/` and `tests/smoke/` have their own projects
	// (jest.a11y.config.js via `npm run check:a11y`, jest.smoke.config.js via
	// `npm run check:smoke`) that swap the @nextcloud/vue mock for real
	// components — so axe-core inspects real markup, and so the smoke sweep
	// meets real prop validation. See those configs' docblocks. Excluded here
	// so `npm test` doesn't also run those specs against the generic stub tree
	// (double-run + false pass: against the stub the smoke sweep in particular
	// would pass for every component while checking nothing).
	testPathIgnorePatterns: [
		'/node_modules/',
		'<rootDir>/tests/a11y/',
		'<rootDir>/tests/smoke/',
	],
	// `setupFilesAfterEnv` (not `setupFiles`) because the setup installs a
	// per-test pinia via `beforeEach`, which only exists once the test
	// framework is in place. It still runs before the test file is loaded, so
	// the `OC` global and the structuredClone polyfill land in time.
	setupFilesAfterEnv: [
		'<rootDir>/tests/setup.js',
	],
}
