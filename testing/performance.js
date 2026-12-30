/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * `@conduction/nextcloud-vue/testing/performance`: the fleet's page budget
 * (hydra ADR-124, "Speed is a test").
 *
 * The speed rule (Ruben, 27 Nov 2026, replacing the flat 300 ms): a main page
 * of an app may add at most 150 ms to the Nextcloud floor for a full page
 * load, warm (page total <= floor + 150 ms), and its first useful content (the
 * first frame after the largest element of the page's main region is in the
 * document; Ruben, 5 Dec 2026, option (b)) appears within 300 ms. The main
 * region's largest contentful paint is reported beside it. The floor is the bare Nextcloud Dashboard, measured in the same run
 * on the same stack. An app lists its main pages in
 * `tests/performance/budget.json` and adds one spec:
 *
 * ```ts
 * // tests/e2e/performance.spec.ts
 * import { test } from '@playwright/test'
 * import { definePerformanceSpec } from '@conduction/nextcloud-vue/testing/performance'
 *
 * definePerformanceSpec(test)
 * ```
 *
 * Each page is loaded twice to prime the caches, then loaded
 * `PERF_PAGE_RUNS` times (default 10); the floor page the same way, once per
 * worker. The verdict is the median of the measured loads. (Ruben, 20 Dec
 * 2026: one prime and three loads read 150-330 ms above two primes and ten
 * loads on the same page, floor and runner, because the loads after a single
 * prime were still warming up; the first-paint specs already used two and ten.) The 150 ms
 * allowance and the 300 ms first-content target scale with
 * `PERF_PAGE_BUDGET_MS / 300` (default 300, so factor 1; the shared CI
 * workflow sets 1000 on pull requests and pushes, because its runners are
 * shared and slower). `PERF_FLOOR_PATH` names another floor page;
 * `PERF_FLOOR_MS` supplies a floor measured elsewhere (for example on the
 * same stack with every Conduction app disabled) instead of measuring one.
 *
 * A page may name its own floor page with `"floor"` in budget.json (Ruben,
 * 28 Nov 2026): an app's admin settings page is held to a core Nextcloud
 * settings page measured in the same run (`/index.php/settings/admin/sharing`),
 * not the Dashboard, so it is judged on what the app adds to a settings page.
 * That floor is always measured; `PERF_FLOOR_PATH` and `PERF_FLOOR_MS` keep
 * standing for the Dashboard floor of every other page.
 *
 * A core Nextcloud page an app restyles (Files under a house style) names the
 * app with `"floorWithout": "<app id>"` (Ruben, 28 Nov 2026): its floor is the
 * same page (or its `"floor"` page) with that app switched off, measured in
 * the same run. The app is switched off and on again through Nextcloud's
 * provisioning API as the admin (`PERF_ADMIN_USER` / `PERF_ADMIN_PASS`, else
 * `NC_ADMIN_USER` / `NC_ADMIN_PASS`, else admin/admin).
 *
 * A page with its own floor (`"floor"` or `"floorWithout"`) is held to that
 * floor for its first useful content too: at most the floor page's own first
 * content plus 150 ms (scaled), and never less than the 300 ms target. It is
 * judged on what the app adds, as its total is.
 *
 * "Usable" is measured from the start of the navigation to the moment all of
 * these hold, and stay true for a quiet window:
 *  - the document has loaded, so every bundle has run;
 *  - the page's ready selector (default: its `main` landmark) is visible;
 *  - no fetch or XHR request is in flight;
 *  - no loading indicator is visible in the viewport (one below the fold, such
 *    as a lazy widget waiting to mount on scroll or idle, does not count).
 *
 * Like `testing/playwright`, this module imports nothing from Playwright and
 * is CommonJS, so it loads from `node_modules` in the runner it targets.
 *
 * @module testing/performance
 */

const fs = require('fs')
const path = require('path')
const { seedFirstVisitOverlaysSeen, seedSetupWizardDismissed } = require('./playwright.js')

/**
 * The scale the run budget is expressed in: `PERF_PAGE_BUDGET_MS / PAGE_TARGET_MS`
 * is the factor every page target is multiplied by in a run. Also the flat
 * page target used when no floor is known.
 */
const PAGE_TARGET_MS = 300

/** What a page may add to the Nextcloud floor for a full load, in ms, warm. */
const FLOOR_ALLOWANCE_MS = 150

/** Target for the first useful content (main-region LCP), in ms from navigation. */
const FIRST_CONTENT_TARGET_MS = 300

/** The floor page: the bare Nextcloud Dashboard. */
const FLOOR_PATH = '/index.php/apps/dashboard/'

/** Priming loads before a page (or floor page) is measured (ADR-124 method, 20 Dec 2026). */
const DEFAULT_PRIMES = 2

/** Measured warm loads per page when `PERF_PAGE_RUNS` is unset; the verdict is their median. */
const DEFAULT_RUNS = 10

/** Target for an API request, in ms of server time. */
const API_TARGET_MS = 100

/** Where an app declares its budget, relative to the app root. */
const BUDGET_FILE = path.join('tests', 'performance', 'budget.json')

/** Selector used when a page declares no `ready` selector of its own. */
const DEFAULT_READY = 'main, [role="main"]'

/** Loading indicators that mean the page is not usable yet. */
const BUSY_SELECTOR = '[aria-busy="true"], .loading-icon, .icon-loading, .icon-loading-small'

/** How long the page must stay settled before the measurement ends. */
const QUIET_MS = 100

/**
 * Requests that never settle by design: presence heartbeats and push
 * channels. Everything else a page fetches counts.
 */
const IGNORED_REQUESTS = [
	/\/heartbeat(\?|$)/,
	/\/apps\/user_status\/api\/v1\/heartbeat/,
	/\/apps\/notify_push\//,
]

/**
 * Read a positive integer from the environment.
 *
 * @param {object} env Environment map.
 * @param {string} name Variable name.
 * @param {number} fallback Value when unset or not a positive integer.
 * @return {number}
 */
function envInt(env, name, fallback) {
	const value = Number.parseInt(String(env[name] ?? '').trim(), 10)
	return Number.isFinite(value) && value > 0 ? value : fallback
}

/**
 * Today as `YYYY-MM-DD`, in UTC.
 *
 * @param {Date} now Clock.
 * @return {string}
 */
function isoDay(now) {
	return now.toISOString().slice(0, 10)
}

/**
 * Find the budget file: an explicit path, `PERF_BUDGET_FILE`, or
 * `tests/performance/budget.json` in the working directory or a parent.
 *
 * @param {object} [options] Options.
 * @param {string} [options.file] Explicit path.
 * @param {object} [options.env] Environment map.
 * @param {string} [options.cwd] Start directory.
 * @return {string} Absolute path.
 * @throws {Error} When no budget file is found.
 */
function findBudgetFile(options = {}) {
	const env = options.env || process.env
	const explicit = options.file || env.PERF_BUDGET_FILE
	if (explicit) {
		return path.resolve(options.cwd || process.cwd(), explicit)
	}
	let dir = path.resolve(options.cwd || process.cwd())
	for (;;) {
		const candidate = path.join(dir, BUDGET_FILE)
		if (fs.existsSync(candidate)) {
			return candidate
		}
		const parent = path.dirname(dir)
		if (parent === dir) {
			throw new Error('No ' + BUDGET_FILE + ' found from ' + (options.cwd || process.cwd())
				+ '. Declare the app\'s main pages there (hydra ADR-124).')
		}
		dir = parent
	}
}

/**
 * Validate a budget declaration and return the problems found.
 *
 * @param {object} budget Parsed `budget.json`.
 * @return {string[]} One message per problem; empty when valid.
 */
function validateBudget(budget) {
	const problems = []
	if (!budget || typeof budget !== 'object' || Array.isArray(budget)) {
		return ['budget.json must be a JSON object']
	}
	if (typeof budget.app !== 'string' || budget.app.trim() === '') {
		problems.push('"app" must name the app id')
	}
	const pages = Array.isArray(budget.pages) ? budget.pages : []
	if (pages.length === 0) {
		problems.push('"pages" must list at least one main page')
	}
	const names = new Set()
	pages.forEach((page, i) => {
		const where = 'pages[' + i + ']'
		if (!page || typeof page.name !== 'string' || page.name.trim() === '') {
			problems.push(where + ' needs a "name"')
			return
		}
		if (names.has(page.name)) {
			problems.push(where + ' repeats the name "' + page.name + '"')
		}
		names.add(page.name)
		if (typeof page.path !== 'string' || !page.path.startsWith('/')) {
			problems.push(where + ' ("' + page.name + '") needs a "path" starting with /')
		}
		if (page.ready !== undefined && (typeof page.ready !== 'string' || page.ready.trim() === '')) {
			problems.push(where + ' ("' + page.name + '") has an empty "ready" selector')
		}
		if (page.floor !== undefined && (typeof page.floor !== 'string' || !page.floor.startsWith('/'))) {
			problems.push(where + ' ("' + page.name + '") has a "floor" that is not a path starting with /')
		}
		if (page.floorWithout !== undefined && (typeof page.floorWithout !== 'string' || !/^[a-z0-9_]+$/.test(page.floorWithout))) {
			problems.push(where + ' ("' + page.name + '") has a "floorWithout" that is not an app id')
		}
	})
	const exceptions = budget.exceptions === undefined ? [] : budget.exceptions
	if (!Array.isArray(exceptions)) {
		problems.push('"exceptions" must be a list')
		return problems
	}
	exceptions.forEach((exception, i) => {
		const where = 'exceptions[' + i + ']'
		if (!exception || typeof exception !== 'object') {
			problems.push(where + ' must be an object')
			return
		}
		const kinds = ['page', 'request'].filter((key) => typeof exception[key] === 'string' && exception[key] !== '')
		if (kinds.length !== 1) {
			problems.push(where + ' must name exactly one "page" or "request"')
		}
		if (exception.page !== undefined && !names.has(exception.page)) {
			problems.push(where + ' names page "' + exception.page + '", which is not in "pages"')
		}
		if (!Number.isInteger(exception.budgetMs) || exception.budgetMs <= 0) {
			problems.push(where + ' needs a positive integer "budgetMs"')
		}
		if (typeof exception.reason !== 'string' || exception.reason.trim().length < 10) {
			problems.push(where + ' needs a "reason" that says why')
		}
		if (typeof exception.expires !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(exception.expires)) {
			problems.push(where + ' needs an "expires" date as YYYY-MM-DD')
		}
		if (exception.firstContentAllowanceMs !== undefined) {
			if (exception.page === undefined) {
				problems.push(where + ' has a "firstContentAllowanceMs", which only a "page" exception may carry')
			} else if (!Number.isInteger(exception.firstContentAllowanceMs) || exception.firstContentAllowanceMs <= 0) {
				problems.push(where + ' needs a positive integer "firstContentAllowanceMs"')
			}
		}
	})
	return problems
}

/**
 * Load and validate the budget file.
 *
 * @param {object} [options] See {@link findBudgetFile}.
 * @return {object} The budget, with `file` set to its path.
 * @throws {Error} When the file is missing, unreadable or invalid.
 */
function loadBudget(options = {}) {
	const file = findBudgetFile(options)
	const budget = JSON.parse(fs.readFileSync(file, 'utf8'))
	const problems = validateBudget(budget)
	if (problems.length > 0) {
		throw new Error(file + ' is not a valid performance budget:\n  - ' + problems.join('\n  - '))
	}
	return { ...budget, file }
}

/**
 * The limits one page is held to in this run.
 *
 * With a floor (`options.floorMs`, the median full load of the floor page in
 * this run) the page's total may be at most `floorMs + allowanceMs`, where
 * the allowance is 150 ms scaled by the run's factor
 * (`PERF_PAGE_BUDGET_MS / 300`, so 500 ms in CI). An unexpired exception
 * replaces the 150 ms allowance with its own `budgetMs` (ms over the floor, at
 * target scale), scaled the same way. An expired exception no longer applies.
 *
 * Without a floor the page is held to the flat run budget (or the exception's
 * scaled `budgetMs`) as before.
 *
 * The first useful content is held to 300 ms scaled by the same factor; an
 * exception's `budgetMs` does not change that. A page with its own floor
 * passes `options.floorFirstContentMs` (the floor page's first content in
 * this run): its first content may then be at most that plus the 150 ms
 * allowance, scaled, and never less than the 300 ms target. An unexpired page
 * exception may carry its own `firstContentAllowanceMs` (ms over the own floor
 * page's first content, at target scale), which replaces that 150 ms; without
 * an own floor it has no effect (WSP4, 14 Dec 2026: a dashboard host mounts
 * its widgets before its first useful content, which no total allowance
 * reaches).
 *
 * @param {object} budget Loaded budget.
 * @param {string} pageName Page name.
 * @param {object} [options] Options.
 * @param {object} [options.env] Environment map.
 * @param {Date} [options.now] Clock.
 * @param {number|null} [options.floorMs] The floor measured in this run.
 * @param {number|null} [options.floorFirstContentMs] The own floor page's first content in this run.
 * @return {{limitMs: number, runBudgetMs: number, floorMs: number|null, allowanceMs: number|null, firstContentLimitMs: number, floorFirstContentMs: number|null, exception: object|null, expired: object|null}}
 */
function pageLimit(budget, pageName, options = {}) {
	const env = options.env || process.env
	const today = isoDay(options.now || new Date())
	const runBudgetMs = envInt(env, 'PERF_PAGE_BUDGET_MS', PAGE_TARGET_MS)
	const factor = runBudgetMs / PAGE_TARGET_MS
	const matches = (budget.exceptions || []).filter((e) => e.page === pageName)
	const exception = matches.find((e) => e.expires >= today) || null
	const expired = exception ? null : (matches[0] || null)
	const floorMs = Number.isFinite(options.floorMs) ? options.floorMs : null
	const targetFirstContentMs = Math.round(FIRST_CONTENT_TARGET_MS * factor)
	if (floorMs === null) {
		const limitMs = exception ? Math.round(exception.budgetMs * factor) : runBudgetMs
		return { limitMs, runBudgetMs, floorMs: null, allowanceMs: null, firstContentLimitMs: targetFirstContentMs, floorFirstContentMs: null, exception, expired }
	}
	const allowanceMs = Math.round((exception ? exception.budgetMs : FLOOR_ALLOWANCE_MS) * factor)
	const floorFirstContentMs = Number.isFinite(options.floorFirstContentMs) ? options.floorFirstContentMs : null
	const firstContentAllowanceMs = exception && Number.isInteger(exception.firstContentAllowanceMs)
		? exception.firstContentAllowanceMs
		: FLOOR_ALLOWANCE_MS
	const firstContentLimitMs = floorFirstContentMs === null
		? targetFirstContentMs
		: Math.max(targetFirstContentMs, floorFirstContentMs + Math.round(firstContentAllowanceMs * factor))
	return { limitMs: floorMs + allowanceMs, runBudgetMs, floorMs, allowanceMs, firstContentLimitMs, floorFirstContentMs, exception, expired }
}

/**
 * Median of a list of numbers.
 *
 * @param {number[]} values Values.
 * @return {number}
 */
function median(values) {
	const sorted = [...values].sort((a, b) => a - b)
	const mid = Math.floor(sorted.length / 2)
	return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

/**
 * Whether a request counts as a pending fetch of the page.
 *
 * @param {object} request Playwright `Request`.
 * @return {boolean}
 */
function isTracked(request) {
	const type = request.resourceType()
	if (type !== 'fetch' && type !== 'xhr') {
		return false
	}
	const url = request.url()
	return !IGNORED_REQUESTS.some((pattern) => pattern.test(url))
}

/**
 * Installed before every document of a measured page: records each
 * largest-contentful-paint candidate with its element, and for every node put
 * into the document (or text changed in it) the frame that followed: the first
 * `requestAnimationFrame` after that DOM change. The first useful content is
 * that frame for the main region's largest element, so it times when the app
 * put its content on screen rather than when the browser presented the frame
 * (a software-composited headless browser takes 90-150 ms per frame to present
 * a 1920x1080 page, time a GPU browser does not spend).
 *
 * The frame is timed with `performance.now()` when its callback runs, not with
 * the callback's timestamp argument: that is the time the frame was begun,
 * which after a long task lies before the change itself (dossiq My work: page
 * attached at 435-645 ms, argument 251-459 ms, callback 512-834 ms).
 */
const PAINT_RECORDER = `(() => {
	if (window.__cnPerfPaint) return
	const store = window.__cnPerfPaint = { lcp: [], attached: new WeakMap() }
	try {
		new PerformanceObserver((list) => {
			for (const e of list.getEntries()) store.lcp.push({ t: e.renderTime || e.loadTime || e.startTime, el: e.element || null })
		}).observe({ type: 'largest-contentful-paint', buffered: true })
	} catch (e) {}
	try {
		new MutationObserver((records) => {
			const change = { frame: null }
			requestAnimationFrame(() => { change.frame = performance.now() })
			for (const record of records) {
				if (record.type === 'characterData') {
					store.attached.set(record.target, change)
					continue
				}
				for (const node of record.addedNodes) store.attached.set(node, change)
			}
		}).observe(document, { childList: true, subtree: true, characterData: true })
	} catch (e) {}
})()`

/**
 * In the measured page: the paint times of the loaded document, from the
 * recorder's store (see PAINT_RECORDER). Self-contained, because Playwright
 * runs its source in the page.
 *
 * The main region is the first visible match of the ready selector. Its
 * largest element is its last LCP candidate. Its attach frame is the latest
 * frame among the change that put the element (or its nearest recorded
 * ancestor) into the document and the changes to its own text children.
 *
 * With a cutoff (`[readySelector, cutoffMs]`, the moment the page became
 * usable, in ms from navigation start) only candidates attached by then
 * count: the read waits for late-presented frames, and content put in after
 * the page was usable is not its first useful content.
 *
 * @param {string|Array} readySelector Ready selector, or `[readySelector, cutoffMs]`.
 * @return {{firstContentMs: number|null, firstContentSource?: string, mainLcpMs?: number|null, lcpMs: number|null, fcpMs: number|null}}
 * @spec openspec/specs/performance-budget/spec.md#requirement-first-useful-content-is-the-first-frame-after-the-main-regions-largest-element-is-attached
 */
function readPaintsInPage(readySelector) {
	const [selector, cutoff] = Array.isArray(readySelector) ? readySelector : [readySelector, null]
	const store = window.__cnPerfPaint
	const fcp = performance.getEntriesByName('first-contentful-paint')[0]
	const fcpMs = fcp ? Math.round(fcp.startTime) : null
	if (!store || store.lcp.length === 0) {
		return { firstContentMs: null, lcpMs: null, fcpMs }
	}
	const visible = (el) => {
		const box = el.getBoundingClientRect()
		return box.width > 0 && box.height > 0
	}
	const frameOf = (node) => {
		const change = node && store.attached ? store.attached.get(node) : undefined
		return change && Number.isFinite(change.frame) ? change.frame : null
	}
	const attachOf = (entry) => {
		let frame = null
		for (let node = entry.el; node && frame === null; node = node.parentNode) {
			frame = frameOf(node)
		}
		if (entry.el) {
			for (const child of Array.from(entry.el.childNodes)) {
				const childFrame = frameOf(child)
				if (childFrame !== null && (frame === null || childFrame > frame)) {
					frame = childFrame
				}
			}
		}
		return frame
	}
	const inTime = (entry) => !Number.isFinite(cutoff) || attachOf(entry) === null || attachOf(entry) <= cutoff
	const candidates = store.lcp.filter(inTime)
	if (candidates.length === 0) {
		return { firstContentMs: null, lcpMs: null, fcpMs }
	}
	const root = Array.from(document.querySelectorAll(selector)).find(visible)
	const inMain = root ? candidates.filter((e) => e.el && root.contains(e.el)) : []
	const largest = inMain.length ? inMain[inMain.length - 1] : candidates[candidates.length - 1]
	const attachFrame = attachOf(largest)
	const lcpOf = (entry) => Math.round(entry.t)
	return {
		firstContentMs: attachFrame === null ? lcpOf(largest) : Math.round(attachFrame),
		firstContentSource: (inMain.length ? 'main' : 'page') + (attachFrame === null ? ' lcp' : ' frame'),
		mainLcpMs: lcpOf(largest),
		lcpMs: lcpOf(candidates[candidates.length - 1]),
		fcpMs,
	}
}

/**
 * Installed before every document of a measured page (one per ready selector):
 * decides in the page itself when it became usable, on the page's own clock
 * (`performance.now()`, ms from navigation start). Usable is the moment the
 * ready root is visible, the document has loaded, no loading indicator is on
 * screen and no tracked fetch/XHR is in flight, provided that holds for the
 * quiet window. The test reads the result once (see {@link awaitUsableInPage}),
 * so Playwright's own polling no longer runs inside the measured window: each
 * poll was a CDP round trip plus a layout on the page's main thread, about
 * 110 ms of a launchpad Workspace load (WSP3, 13 Dec 2026).
 *
 * A DOM change is stamped when its MutationObserver callback runs; the
 * readiness check (one layout) runs at the next frame, or at most every 100 ms
 * without changes (a stylesheet that hides a spinner changes no DOM), and a
 * state reached at that check is dated to the earliest change since the last
 * one. Fetch and XHR are counted by wrapping them once per document.
 * Self-contained: Playwright serialises it into the page.
 *
 * @param {{key: string, ready: string, busy: string, quietMs: number, ignored: string[]}} config Recorder settings.
 * @return {void}
 * @spec openspec/specs/performance-budget/spec.md#requirement-usable-is-timed-in-the-page-not-by-the-tests-polling
 */
function usableRecorder(config) {
	const all = window.__cnPerfUsable = window.__cnPerfUsable || {}
	if (all[config.key]) {
		return
	}
	const now = () => performance.now()
	// Requests: one shared counter per document, whatever the number of recorders.
	let net = window.__cnPerfNet
	if (!net) {
		net = window.__cnPerfNet = { inflight: 0, listeners: [] }
		const ignored = config.ignored.map((source) => new RegExp(source))
		const tracked = (url) => !ignored.some((pattern) => pattern.test(String(url)))
		const begin = () => {
			net.inflight += 1
			net.listeners.forEach((listener) => listener(now()))
		}
		const end = () => {
			net.inflight = Math.max(0, net.inflight - 1)
			const at = now()
			net.listeners.forEach((listener) => listener(at))
		}
		if (typeof window.fetch === 'function') {
			const ownFetch = window.fetch
			window.fetch = function(input) {
				const url = input && typeof input === 'object' && 'url' in input ? input.url : input
				if (!tracked(url)) {
					return ownFetch.apply(this, arguments)
				}
				begin()
				let result
				try {
					result = ownFetch.apply(this, arguments)
				} catch (error) {
					end()
					throw error
				}
				// A fetch is done when its response has arrived (as Playwright's `requestfinished`
				// is): the body is read by the app afterwards, and a failed one ends here too.
				Promise.resolve(result).then(end, end)
				return result
			}
		}
		if (typeof window.XMLHttpRequest === 'function') {
			const proto = window.XMLHttpRequest.prototype
			const ownOpen = proto.open
			const ownSend = proto.send
			proto.open = function(method, url) {
				this.__cnPerfTracked = tracked(url)
				return ownOpen.apply(this, arguments)
			}
			proto.send = function() {
				if (this.__cnPerfTracked && !this.__cnPerfCounted) {
					this.__cnPerfCounted = true
					begin()
					this.addEventListener('loadend', () => {
						this.__cnPerfCounted = false
						end()
					}, { once: true })
				}
				return ownSend.apply(this, arguments)
			}
		}
	}

	const store = all[config.key] = { usableAt: null, cutoffAt: null, frameAfter: null, waiters: [], looks: false, since: null, timer: null, changedAt: null, checkedAt: -Infinity }
	const visible = (el) => {
		const box = el.getBoundingClientRect()
		return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'
	}
	// A loading indicator counts only while it is on screen (lazy content below the fold may wait).
	const onScreen = (el) => {
		const box = el.getBoundingClientRect()
		return box.bottom > 0 && box.right > 0 && box.top < window.innerHeight && box.left < window.innerWidth
	}
	const finish = () => {
		store.usableAt = store.since
		store.cutoffAt = store.frameAfter !== null ? store.frameAfter : store.since + config.quietMs
		store.waiters.splice(0).forEach((resolve) => resolve())
	}
	const check = (stamp) => {
		if (store.usableAt !== null) {
			return
		}
		store.checkedAt = now()
		const changedAt = store.changedAt
		store.changedAt = null
		let looks = false
		if (net.inflight === 0 && document.readyState === 'complete') {
			const root = Array.from(document.querySelectorAll(config.ready)).find(visible)
			const busy = Array.from(document.querySelectorAll(config.busy)).some((el) => visible(el) && onScreen(el))
			looks = Boolean(root) && !busy
		}
		if (looks && !store.looks) {
			const since = store.since = stamp !== undefined ? stamp : (changedAt !== null ? changedAt : store.checkedAt)
			// The frame after: content attached by the change that made the page usable has
			// its attach frame (PAINT_RECORDER) by then, so it still counts as first content.
			store.frameAfter = null
			requestAnimationFrame(() => {
				if (store.since === since) {
					store.frameAfter = now()
				}
			})
			clearTimeout(store.timer)
			store.timer = setTimeout(() => {
				if (store.looks && store.usableAt === null) {
					finish()
				}
			}, Math.max(0, store.since + config.quietMs - now()))
		} else if (!looks) {
			store.since = null
			clearTimeout(store.timer)
		}
		store.looks = looks
	}
	// A request starting ends the settled state; the last one ending is when an
	// already-ready page became usable.
	net.listeners.push((at) => check(at))
	try {
		new MutationObserver(() => {
			if (store.changedAt === null) {
				store.changedAt = now()
			}
		}).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-busy'] })
	} catch {
		// No MutationObserver: the 100 ms checks still run.
	}
	const frame = () => {
		if (store.usableAt !== null) {
			return
		}
		if (store.changedAt !== null || now() - store.checkedAt >= 100) {
			check()
		}
		requestAnimationFrame(frame)
	}
	requestAnimationFrame(frame)
	// A page whose frames do not run (a background tab) is still checked.
	const backup = setInterval(() => {
		if (store.usableAt !== null) {
			clearInterval(backup)
			return
		}
		if (now() - store.checkedAt >= 100) {
			check()
		}
	}, 100)
	window.addEventListener('load', () => check(now()))
}

/**
 * In the measured page: resolve with the moment the page became usable (ms
 * from navigation start, see {@link usableRecorder}), or null after the
 * timeout, with `cutoffMs`, the frame after it (the cutoff for first useful
 * content, see {@link readPaints}). Resolves to `{ recorder: false }` when the recorder is not
 * installed on this document. Self-contained, because Playwright runs its
 * source in the page; awaiting it costs the page nothing while it loads.
 *
 * @param {Array} arg `[key, timeoutMs]`: the recorder key and how long to wait.
 * @return {Promise<{recorder: boolean, usableMs?: number|null, cutoffMs?: number|null}>}
 */
function awaitUsableInPage(arg) {
	const [key, timeoutMs] = arg
	const store = window.__cnPerfUsable && window.__cnPerfUsable[key]
	if (!store) {
		return Promise.resolve({ recorder: false })
	}
	const found = () => ({ recorder: true, usableMs: store.usableAt, cutoffMs: store.cutoffAt })
	if (store.usableAt !== null) {
		return Promise.resolve(found())
	}
	return new Promise((resolve) => {
		const timer = setTimeout(() => resolve({ recorder: true, usableMs: null }), timeoutMs)
		store.waiters.push(() => {
			clearTimeout(timer)
			resolve(found())
		})
	})
}

/** Usable recorders installed, per page: the keys. */
const usableRecorders = new WeakMap()

/**
 * The recorder key for a ready selector and quiet window.
 *
 * @param {string} ready Ready selector.
 * @param {number} quietMs Quiet window.
 * @return {string}
 */
function usableKey(ready, quietMs) {
	return ready + '|' + quietMs
}

/**
 * Install the usable recorder for a ready selector on a page once. A page
 * without `addInitScript` (a test double) is measured by polling.
 *
 * @param {object} page Playwright `Page`.
 * @param {string} ready Ready selector.
 * @param {number} quietMs Quiet window.
 * @return {Promise<boolean>} Whether the page carries the recorder.
 */
async function recordUsable(page, ready, quietMs) {
	if (typeof page.addInitScript !== 'function') {
		return false
	}
	const key = usableKey(ready, quietMs)
	const keys = usableRecorders.get(page) || new Set()
	usableRecorders.set(page, keys)
	if (!keys.has(key)) {
		keys.add(key)
		await page.addInitScript(usableRecorder, {
			key,
			ready,
			busy: BUSY_SELECTOR,
			quietMs,
			ignored: IGNORED_REQUESTS.map((pattern) => pattern.source),
		})
	}
	return true
}

/** Pages that already carry the paint recorder. */
const recording = new WeakSet()

/**
 * Install the paint recorder on a page once. A page without `addInitScript`
 * (a test double, a non-Playwright runner) reports no paint times.
 *
 * @param {object} page Playwright `Page`.
 * @return {Promise<void>}
 */
async function recordPaints(page) {
	if (recording.has(page) || typeof page.addInitScript !== 'function') {
		return
	}
	recording.add(page)
	await page.addInitScript(PAINT_RECORDER)
}

/**
 * Read the paint times of the loaded document, in ms from navigation start.
 * `firstContentMs` is the first frame after the largest element (last LCP
 * candidate) inside the visible ready root (the main region) was put into the
 * document, else that of the page's largest element; when no attach was
 * recorded for it, its LCP time (`firstContentSource` says which: `main` or
 * `page`, then `frame` or `lcp`). `mainLcpMs` is that element's LCP time,
 * reported beside it, and `lcpMs` the page's. All null when the browser
 * reports no LCP (not Chromium) or the recorder is absent. LCP only considers
 * text and images, so a main region holding neither falls back to the page's
 * largest element.
 *
 * @param {object} page Playwright `Page`.
 * @param {string} ready Ready selector.
 * @param {number|null} [cutoffMs] When the page became usable, in ms from navigation start: later content does not count.
 * @return {Promise<{firstContentMs: number|null, mainLcpMs?: number|null, lcpMs: number|null, fcpMs: number|null}>}
 * @spec openspec/specs/performance-budget/spec.md#requirement-first-useful-content-is-the-first-frame-after-the-main-regions-largest-element-is-attached
 */
async function readPaints(page, ready, cutoffMs = null) {
	const none = { firstContentMs: null, lcpMs: null, fcpMs: null }
	if (typeof page.addInitScript !== 'function') {
		return none
	}
	// LCP entries arrive when their frame is presented, which a software-composited
	// browser does 100-200 ms after painting it: let the frames in flight present.
	await page.evaluate(presentPendingFrames).catch(() => {})
	const arg = Number.isFinite(cutoffMs) ? [ready, cutoffMs] : ready
	const paints = await page.evaluate(readPaintsInPage, arg).catch(() => none)
	return paints || none
}

/**
 * In the measured page: resolve once three more frames have run and 100 ms
 * have passed (at most 1.5 s), so frames painted before the read are presented
 * and their largest-contentful-paint entries delivered.
 *
 * @return {Promise<void>}
 */
function presentPendingFrames() {
	return new Promise((resolve) => {
		const cap = setTimeout(resolve, 1500)
		let frames = 0
		const step = () => {
			frames += 1
			if (frames < 3) {
				requestAnimationFrame(step)
				return
			}
			setTimeout(() => {
				clearTimeout(cap)
				resolve()
			}, 100)
		}
		requestAnimationFrame(step)
	})
}

/**
 * Wait, without polling, for the page's own usable time (see
 * {@link usableRecorder}). `{ recorder: false }` when this document has no
 * recorder or the read failed (the document was replaced, e.g. by a redirect):
 * the caller then measures by polling.
 *
 * @param {object} page Playwright `Page`.
 * @param {string} key Recorder key.
 * @param {number} timeoutMs Give up after this long.
 * @return {Promise<{recorder: boolean, usableMs?: number|null}>}
 */
async function measureInPage(page, key, timeoutMs) {
	const result = await page.evaluate(awaitUsableInPage, [key, timeoutMs]).catch(() => null)
	return result && typeof result === 'object' && result.recorder === true ? result : { recorder: false }
}

/**
 * Load one URL and measure when it becomes usable.
 *
 * @param {object} page Playwright `Page`.
 * @param {string} url Path or URL to load.
 * @param {object} [options] Options.
 * @param {string} [options.ready] Ready selector.
 * @param {number} [options.timeoutMs] Give up after this long.
 * @param {number} [options.quietMs] Settled window.
 * @param {() => number} [options.clock] Millisecond clock.
 * @return {Promise<{usableMs: number|null, usableSource: string, firstContentMs: number|null, lcpMs: number|null, fcpMs: number|null, requests: object[], pending: string[]}>}
 *   `usableMs` (the total full load) is null when the page did not become
 *   usable within the timeout. The paint times are null when the browser
 *   reports none; see {@link readPaints}.
 */
async function measureLoad(page, url, options = {}) {
	const clock = options.clock || (() => Date.now())
	const ready = options.ready || DEFAULT_READY
	const quietMs = options.quietMs ?? QUIET_MS
	const timeoutMs = options.timeoutMs ?? 10000
	const inflight = new Map()
	const requests = []
	let lastSettled

	const onRequest = (request) => {
		if (isTracked(request)) {
			inflight.set(request, clock())
		}
	}
	const onDone = (request) => {
		if (!inflight.has(request)) {
			return
		}
		const end = clock()
		requests.push({ method: request.method(), url: request.url(), ms: end - inflight.get(request) })
		inflight.delete(request)
		lastSettled = end
	}
	page.on('request', onRequest)
	page.on('requestfinished', onDone)
	page.on('requestfailed', onDone)

	await recordPaints(page)
	const pageSide = await recordUsable(page, ready, quietMs)
	const start = clock()
	lastSettled = start
	let usableAt = null
	let paints = { firstContentMs: null, lcpMs: null, fcpMs: null }
	try {
		await page.goto(url, { waitUntil: 'commit', timeout: timeoutMs })
		// A request the previous document sent while this navigation ran is torn down
		// with that document and never reports finished or failed, so it would hold
		// the load open until the timeout. This document's requests start after commit.
		inflight.clear()
		if (pageSide) {
			const measured = await measureInPage(page, usableKey(ready, quietMs), Math.max(0, timeoutMs - (clock() - start)))
			if (measured.recorder) {
				if (Number.isFinite(measured.usableMs)) {
					paints = await readPaints(page, ready, Number.isFinite(measured.cutoffMs) ? measured.cutoffMs : measured.usableMs)
				}
				return {
					usableMs: Number.isFinite(measured.usableMs) ? Math.round(measured.usableMs) : null,
					usableSource: 'page',
					...paints,
					requests,
					pending: Array.from(inflight.keys()).map((request) => request.method() + ' ' + request.url()),
				}
			}
		}
		let settledSince = null
		let lookedReady = false
		while (clock() - start < timeoutMs) {
			const state = await page.evaluate(([readySelector, busySelector]) => {
				const visible = (el) => {
					const box = el.getBoundingClientRect()
					return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'
				}
				// A loading indicator counts only while it is on screen: content below the fold
				// may load on scroll or idle (lazy widgets show a waiting state until then)
				// without holding up what the user sees.
				const onScreen = (el) => {
					const box = el.getBoundingClientRect()
					return box.bottom > 0 && box.right > 0 && box.top < window.innerHeight && box.left < window.innerWidth
				}
				const root = Array.from(document.querySelectorAll(readySelector)).find(visible)
				const busy = Array.from(document.querySelectorAll(busySelector)).some((el) => visible(el) && onScreen(el))
				// Before `load` the bundles are still parsing: nothing has had a chance to fetch yet.
				return { ready: Boolean(root) && document.readyState === 'complete', busy }
			}, [ready, BUSY_SELECTOR]).catch(() => ({ ready: false, busy: true }))
			const now = clock()
			const looksReady = state.ready && !state.busy
			if (looksReady && inflight.size === 0) {
				// Already looking ready while the last request ran: usable when it ended.
				settledSince = settledSince ?? (lookedReady ? lastSettled : now)
				if (now - settledSince >= quietMs && now - lastSettled >= quietMs) {
					usableAt = settledSince
					break
				}
			} else {
				settledSince = null
			}
			lookedReady = looksReady
			await page.waitForTimeout(10)
		}
		if (usableAt !== null) {
			// The moment the page became usable, on the page's clock (ms from navigation start).
			const pageNow = await page.evaluate(() => performance.now()).catch(() => null)
			const cutoffMs = Number.isFinite(pageNow) ? pageNow - (clock() - usableAt) : null
			paints = await readPaints(page, ready, cutoffMs)
		}
	} finally {
		page.off('request', onRequest)
		page.off('requestfinished', onDone)
		page.off('requestfailed', onDone)
	}
	return {
		usableMs: usableAt === null ? null : usableAt - start,
		usableSource: 'poll',
		...paints,
		requests,
		pending: Array.from(inflight.keys()).map((request) => request.method() + ' ' + request.url()),
	}
}

/**
 * Prime a page `primes` times, then measure it `runs` times.
 *
 * @param {object} page Playwright `Page`.
 * @param {object} target Page entry from `budget.json`.
 * @param {object} [options] Options for {@link measureLoad}, plus `runs`
 *   (default {@link DEFAULT_RUNS}) and `primes` (default {@link DEFAULT_PRIMES}).
 * @return {Promise<{name: string, path: string, loads: number[], medianMs: number|null, firstContent: number[], firstContentMs: number|null, failure: string|null, slowest: object[]}>}
 *   `medianMs` is the median total full load; `firstContentMs` the median
 *   first useful content and `mainLcpMs` the median largest contentful paint
 *   of the same element, null when the browser reported none.
 */
async function measurePage(page, target, options = {}) {
	const runs = options.runs ?? DEFAULT_RUNS
	const primes = Math.max(1, options.primes ?? DEFAULT_PRIMES)
	let prime = null
	for (let i = 0; i < primes; i++) {
		prime = await measureLoad(page, target.path, { ...options, ready: target.ready })
		if (prime.usableMs === null) {
			break
		}
	}
	if (prime.usableMs === null) {
		return {
			name: target.name,
			path: target.path,
			loads: [],
			medianMs: null,
			firstContent: [],
			firstContentMs: null,
			failure: 'never became usable on the priming load; still pending: ' + (prime.pending.join(', ') || 'none (ready selector "' + (target.ready || DEFAULT_READY) + '" not visible, or a loading indicator stayed up)'),
			slowest: slowest(prime.requests),
		}
	}
	const loads = []
	const firstContent = []
	const mainLcp = []
	const seen = []
	for (let i = 0; i < runs; i++) {
		const result = await measureLoad(page, target.path, { ...options, ready: target.ready })
		seen.push(...result.requests)
		if (result.usableMs === null) {
			return {
				name: target.name,
				path: target.path,
				loads,
				medianMs: null,
				firstContent,
				firstContentMs: null,
				failure: 'not usable on warm load ' + (i + 1) + '; still pending: ' + (result.pending.join(', ') || 'none'),
				slowest: slowest(seen),
			}
		}
		loads.push(result.usableMs)
		if (Number.isFinite(result.firstContentMs)) {
			firstContent.push(result.firstContentMs)
		}
		if (Number.isFinite(result.mainLcpMs)) {
			mainLcp.push(result.mainLcpMs)
		}
	}
	return {
		name: target.name,
		path: target.path,
		loads,
		medianMs: median(loads),
		firstContent,
		firstContentMs: firstContent.length === loads.length ? median(firstContent) : null,
		mainLcpMs: mainLcp.length === loads.length ? median(mainLcp) : null,
		failure: null,
		slowest: slowest(seen),
	}
}

/**
 * The slowest requests seen, slowest first.
 *
 * @param {object[]} requests Measured requests.
 * @param {number} [count] How many.
 * @return {object[]}
 */
function slowest(requests, count = 8) {
	return [...requests].sort((a, b) => b.ms - a.ms).slice(0, count)
}

/**
 * Whether a measured page meets its limits.
 *
 * @param {object} result From {@link measurePage}.
 * @param {object} limit From {@link pageLimit}.
 * @return {boolean}
 */
function withinLimits(result, limit) {
	if (result.failure || result.medianMs === null || result.medianMs > limit.limitMs) {
		return false
	}
	return !(limit.floorMs !== null && limit.floorMs !== undefined
		&& Number.isFinite(result.firstContentMs) && result.firstContentMs > limit.firstContentLimitMs)
}

/**
 * One line per page in the report: floor, total, total minus floor and first
 * useful content, each against its limit.
 *
 * @param {object} result From {@link measurePage}.
 * @param {object} limit From {@link pageLimit}.
 * @return {string}
 */
function formatSummary(result, limit) {
	if (result.medianMs === null) {
		return result.name + ': not usable'
	}
	const content = Number.isFinite(result.firstContentMs)
		? result.firstContentMs + ' ms (limit ' + limit.firstContentLimitMs + ')'
		+ (Number.isFinite(result.mainLcpMs) ? ', its largest contentful paint ' + result.mainLcpMs + ' ms' : '')
		: 'not reported'
	if (limit.floorMs === null || limit.floorMs === undefined) {
		return result.name + ': ' + result.medianMs + ' ms of ' + limit.limitMs + ' ms, first useful content ' + content
	}
	const over = result.medianMs - limit.floorMs
	return result.name + ': floor ' + limit.floorMs + ' ms, total ' + result.medianMs + ' ms, total - floor '
		+ (over >= 0 ? '+' : '') + over + ' ms (limit +' + limit.allowanceMs + '), first useful content ' + content
}

/**
 * The failure message for a page over its limits, with its request table.
 *
 * @param {object} result From {@link measurePage}.
 * @param {object} limit From {@link pageLimit}.
 * @return {string}
 */
function formatFailure(result, limit) {
	const loadsText = '(median of ' + result.loads.join(', ') + ' ms)'
	const hasFloor = limit.floorMs !== null && limit.floorMs !== undefined
	const problems = []
	if (!result.failure && hasFloor) {
		const over = result.medianMs - limit.floorMs
		if (result.medianMs > limit.limitMs) {
			problems.push('loaded in ' + result.medianMs + ' ms ' + loadsText + ', ' + over + ' ms over the '
				+ limit.floorMs + ' ms Nextcloud floor; a page may add at most ' + limit.allowanceMs + ' ms')
		}
		if (Number.isFinite(result.firstContentMs) && result.firstContentMs > limit.firstContentLimitMs) {
			problems.push('showed its first useful content at ' + result.firstContentMs + ' ms (median of '
				+ result.firstContent.join(', ') + ' ms), over the ' + limit.firstContentLimitMs + ' ms target'
				+ (Number.isFinite(limit.floorFirstContentMs) ? ' (the floor page showed its own at ' + limit.floorFirstContentMs + ' ms)' : ''))
		}
	}
	let head
	if (result.failure) {
		head = result.name + ' (' + result.path + ') ' + result.failure
	} else if (hasFloor) {
		head = result.name + ' (' + result.path + ') ' + problems.join('; and ')
	} else {
		head = result.name + ' (' + result.path + ') was usable in ' + result.medianMs + ' ms ' + loadsText
			+ ', over its ' + limit.limitMs + ' ms budget'
	}
	const rows = result.slowest.map((r) => '  ' + String(r.ms).padStart(6) + ' ms  ' + r.method + ' ' + r.url)
	const note = limit.expired
		? '\nAn exception for this page expired on ' + limit.expired.expires + ' and no longer applies.'
		: ''
	return head + note + (rows.length ? '\nSlowest requests during the warm loads:\n' + rows.join('\n') : '')
}

/** Floor measurements of this worker, by floor path: one per run, shared by every page test. */
const floors = new Map()

/**
 * Where a run keeps its floor, so a worker Playwright restarts after a failed
 * test reuses it instead of measuring again. Null without a cache directory.
 *
 * @param {string|undefined} cacheDir Directory that lives for one run (the project's output dir).
 * @param {string} floorPath Floor page.
 * @return {string|null}
 */
function floorCacheFile(cacheDir, floorPath) {
	return cacheDir ? path.join(cacheDir, '.perf-floor-' + floorPath.replace(/[^a-z0-9]+/gi, '_') + '.json') : null
}

/**
 * Switch an app on or off through Nextcloud's provisioning API, as the admin.
 *
 * @param {object} page Playwright `Page` (its `request` carries the base URL).
 * @param {string} appId App id.
 * @param {boolean} enabled True to switch it on.
 * @param {object} env Environment map.
 * @return {Promise<void>}
 * @throws {Error} When Nextcloud refuses.
 */
async function setAppEnabled(page, appId, enabled, env) {
	const user = env.PERF_ADMIN_USER || env.NC_ADMIN_USER || 'admin'
	const pass = env.PERF_ADMIN_PASS || env.NC_ADMIN_PASS || 'admin'
	const headers = {
		'OCS-APIREQUEST': 'true',
		Accept: 'application/json',
		Authorization: 'Basic ' + Buffer.from(user + ':' + pass).toString('base64'),
	}
	const url = '/ocs/v2.php/cloud/apps/' + encodeURIComponent(appId) + '?format=json'
	const response = enabled ? await page.request.post(url, { headers }) : await page.request.delete(url, { headers })
	if (!response.ok()) {
		throw new Error('Nextcloud refused to switch ' + appId + (enabled ? ' on' : ' off') + ' for the floor (HTTP ' + response.status() + ')')
	}
}

/**
 * The Nextcloud floor for this run: `PERF_FLOOR_MS` when set, else the floor
 * page (`PERF_FLOOR_PATH`, default the Dashboard) primed and measured like an
 * app page, once per run. Within a worker the measurement is shared in
 * memory; across workers (Playwright starts a new one after every failed
 * test) through `options.cacheDir`, which must live for one run only.
 *
 * @param {object} page Playwright `Page`.
 * @param {object} [options] Options.
 * @param {object} [options.env] Environment map.
 * @param {number} [options.runs] Warm loads.
 * @param {number} [options.timeoutMs] Per-load timeout.
 * @param {() => number} [options.clock] Millisecond clock.
 * @param {string} [options.cacheDir] Run-scoped directory to share the floor through.
 * @param {string} [options.floorPath] A page's own floor page (budget.json `floor`); always measured.
 * @param {string} [options.withoutApp] Measure the floor page with this app switched off (budget.json
 *   `floorWithout`); the app is switched on again afterwards, also when the measurement fails.
 * @param {boolean} [options.fresh] Measure again, ignoring and not replacing the floor shared in
 *   this run (the re-measurement of a page over its budget).
 * @return {Promise<{path: string, medianMs: number|null, loads: number[], firstContentMs: number|null, source: string, failure: string|null, withoutApp?: string}>}
 */
function measureFloor(page, options = {}) {
	const env = options.env || process.env
	const withoutApp = typeof options.withoutApp === 'string' && options.withoutApp !== '' ? options.withoutApp : null
	if (withoutApp) {
		return measureFloorWithout(page, withoutApp, { ...options, env })
	}
	const own = typeof options.floorPath === 'string' && options.floorPath.trim() !== ''
	const given = own ? 0 : envInt(env, 'PERF_FLOOR_MS', 0)
	const floorPath = own ? options.floorPath.trim() : (String(env.PERF_FLOOR_PATH || '').trim() || FLOOR_PATH)
	if (given > 0) {
		return Promise.resolve({ path: floorPath, medianMs: given, loads: [], firstContentMs: null, source: 'PERF_FLOOR_MS', failure: null })
	}
	if (options.fresh) {
		return measurePage(page, { name: 'Nextcloud floor', path: floorPath }, { runs: options.runs, primes: options.primes, timeoutMs: options.timeoutMs, clock: options.clock })
			.then((result) => ({ path: floorPath, medianMs: result.medianMs, loads: result.loads, firstContentMs: result.firstContentMs, source: 'measured', failure: result.failure }))
	}
	if (floors.has(floorPath)) {
		return floors.get(floorPath)
	}
	const file = floorCacheFile(options.cacheDir, floorPath)
	if (file) {
		try {
			const stored = JSON.parse(fs.readFileSync(file, 'utf8'))
			if (stored && Number.isFinite(stored.medianMs) && !stored.failure) {
				const shared = Promise.resolve(stored)
				floors.set(floorPath, shared)
				return shared
			}
		} catch {
			// Not measured yet in this run.
		}
	}
	const pending = measurePage(page, { name: 'Nextcloud floor', path: floorPath }, { runs: options.runs, primes: options.primes, timeoutMs: options.timeoutMs, clock: options.clock })
		.then((result) => ({ path: floorPath, medianMs: result.medianMs, loads: result.loads, firstContentMs: result.firstContentMs, source: 'measured', failure: result.failure }))
	floors.set(floorPath, pending)
	pending.then((floor) => {
		if (floor.failure) {
			// A failed floor is not kept: the next page test tries again.
			floors.delete(floorPath)
			return
		}
		if (file) {
			try {
				fs.mkdirSync(path.dirname(file), { recursive: true })
				fs.writeFileSync(file, JSON.stringify(floor))
			} catch {
				// Sharing is an optimisation; the in-memory floor still holds.
			}
		}
	}, () => floors.delete(floorPath))
	return pending
}

/**
 * The floor of a restyled core page: the same page with the app switched off,
 * measured in this run (once per worker, shared in memory and through the
 * cache directory like {@link measureFloor}).
 *
 * @param {object} page Playwright `Page`.
 * @param {string} appId App to switch off while the floor is measured.
 * @param {object} options See {@link measureFloor}; `floorPath` is required.
 * @return {Promise<object>} As {@link measureFloor}, with `withoutApp` set.
 */
function measureFloorWithout(page, appId, options) {
	const floorPath = String(options.floorPath || '').trim()
	if (!floorPath) {
		return Promise.reject(new Error('A floor without ' + appId + ' needs the floor page path'))
	}
	const key = floorPath + '#without-' + appId
	if (!options.fresh && floors.has(key)) {
		return floors.get(key)
	}
	const file = options.fresh ? null : floorCacheFile(options.cacheDir, key)
	if (file) {
		try {
			const stored = JSON.parse(fs.readFileSync(file, 'utf8'))
			if (stored && Number.isFinite(stored.medianMs) && !stored.failure) {
				const shared = Promise.resolve(stored)
				floors.set(key, shared)
				return shared
			}
		} catch {
			// Not measured yet in this run.
		}
	}
	const pending = (async () => {
		await setAppEnabled(page, appId, false, options.env)
		let result
		try {
			result = await measurePage(page, { name: 'Nextcloud floor without ' + appId, path: floorPath }, { runs: options.runs, primes: options.primes, timeoutMs: options.timeoutMs, clock: options.clock })
		} finally {
			await setAppEnabled(page, appId, true, options.env)
		}
		return { path: floorPath, withoutApp: appId, medianMs: result.medianMs, loads: result.loads, firstContentMs: result.firstContentMs, source: 'measured', failure: result.failure }
	})()
	if (options.fresh) {
		return pending
	}
	floors.set(key, pending)
	pending.then((floor) => {
		if (floor.failure) {
			floors.delete(key)
			return
		}
		if (file) {
			try {
				fs.mkdirSync(path.dirname(file), { recursive: true })
				fs.writeFileSync(file, JSON.stringify(floor))
			} catch {
				// Sharing is an optimisation; the in-memory floor still holds.
			}
		}
	}, () => floors.delete(key))
	return pending
}

/**
 * Judge a page, re-measuring it once when it is over its limits (Ruben, 22 Dec
 * 2026). The same code flapped between pass and fail on the runner's load
 * (launchpad Workspace: pass at 36612b5e, red at 5e1b9a8e with no app diff),
 * so one over-budget reading is not a verdict: the floor and the page are
 * measured again with the same primes and runs, and the page fails only when
 * both readings are over. Limits, allowance and floor rule are unchanged.
 *
 * @param {(options: {fresh: boolean}) => Promise<{result: object, limit: object}>} measureOnce
 *   Measures floor and page; `fresh` asks for a new floor instead of the one shared in the run.
 * @param {object} [options] Options.
 * @param {boolean} [options.recheck] False to judge on the first reading alone.
 * @return {Promise<{first: {result: object, limit: object}, second: {result: object, limit: object}|null, passed: boolean}>}
 */
async function judgeWithRecheck(measureOnce, options = {}) {
	const first = await measureOnce({ fresh: false })
	if (withinLimits(first.result, first.limit)) {
		return { first, second: null, passed: true }
	}
	if (options.recheck === false || first.result.failure) {
		return { first, second: null, passed: false }
	}
	const second = await measureOnce({ fresh: true })
	return { first, second, passed: withinLimits(second.result, second.limit) }
}

/**
 * The failure message after a re-measurement: both readings, each with its
 * own floor, so a reader sees whether the page or the runner moved.
 *
 * @param {{result: object, limit: object}} first First reading.
 * @param {{result: object, limit: object}|null} second Re-measurement, or null when none ran.
 * @return {string}
 */
function formatRecheckFailure(first, second) {
	if (!second) {
		return formatFailure(first.result, first.limit)
	}
	return 'Over its budget on both measurements.\nFirst: ' + formatSummary(first.result, first.limit)
		+ '\nRe-measured (floor and page again): ' + formatFailure(second.result, second.limit)
}

/**
 * Declare one Playwright test per page in the app's budget file.
 *
 * @param {object} test Playwright's `test` function, with its `describe`.
 * @param {object} [options] Options.
 * @param {string} [options.file] Budget file; see {@link findBudgetFile}.
 * @param {object} [options.env] Environment map.
 * @return {object} The loaded budget.
 */
function definePerformanceSpec(test, options = {}) {
	const env = options.env || process.env
	const budget = loadBudget(options)
	const runs = envInt(env, 'PERF_PAGE_RUNS', DEFAULT_RUNS)
	const recheck = String(env.PERF_RECHECK === undefined ? '1' : env.PERF_RECHECK).trim() !== '0'

	// No trace while measuring. A Playwright trace (the fleet configs use
	// 'retain-on-failure') snapshots the DOM on every action, and the
	// measurement polls the page every few milliseconds, so the recorder's
	// cost grows with the page's DOM and lands in the number: thematiq's
	// Theming settings page (101 KB of HTML) read ~200 ms slower than with
	// tracing off, the Sharing floor page next to it hardly moved
	// (done-thematiq, 29 Nov 2026). A failure still has its message, the
	// slowest requests and the attached JSON. Playwright takes `trace` only
	// at the top level of a test file ("Cannot use({ trace }) in a describe
	// group, because it forces a new worker"), which is where the spec file
	// calls this function, so it is set here, before the describe block.
	if (typeof test.use === 'function') {
		test.use({ trace: 'off' })
	}
	test.describe('performance budget (ADR-124)', () => {
		for (const target of budget.pages) {
			test(target.name + ' is usable within its budget', async ({ page }, testInfo) => {
				const runLimit = pageLimit(budget, target.name, { env })
				const timeoutMs = Math.max(10000, runLimit.limitMs * 10)
				// Room for the re-measurement of a page over its budget: floor and page again.
				test.setTimeout(timeoutMs * (2 * (runs + DEFAULT_PRIMES) + 2) * (recheck ? 2 : 1))
				await seedFirstVisitOverlaysSeen(page, budget.app).catch(() => {})
				// The page a returning user opens: the optional setup wizard is closed once per
				// browser, and a fresh test context would otherwise time it on every load.
				await seedSetupWizardDismissed(page, budget.app).catch(() => {})
				const ownFloor = Boolean(target.floor || target.floorWithout)
				const measureOnce = async ({ fresh }) => {
					const floor = await measureFloor(page, {
						env,
						runs,
						timeoutMs,
						cacheDir: testInfo.project && testInfo.project.outputDir,
						floorPath: target.floorWithout ? (target.floor || target.path) : target.floor,
						withoutApp: target.floorWithout,
						fresh,
					})
					if (floor.failure || floor.medianMs === null) {
						throw new Error('The Nextcloud floor page (' + floor.path + ') ' + (floor.failure || 'was not measured')
							+ '; without it no page can be judged. Set PERF_FLOOR_PATH or PERF_FLOOR_MS.')
					}
					const limit = pageLimit(budget, target.name, {
						env,
						floorMs: floor.medianMs,
						floorFirstContentMs: ownFloor ? floor.firstContentMs : null,
					})
					const result = await measurePage(page, target, { runs, timeoutMs })
					return { floor, limit, result }
				}
				const verdict = await judgeWithRecheck(measureOnce, { recheck })
				const final = verdict.second || verdict.first
				const summary = formatSummary(final.result, final.limit)
				testInfo.annotations.push({
					type: 'performance',
					description: verdict.second
						? summary + ' (re-measured; first reading: ' + formatSummary(verdict.first.result, verdict.first.limit) + ')'
						: summary,
				})
				const report = ({ floor, limit, result }) => ({
					...result,
					floor,
					overFloorMs: result.medianMs === null ? null : result.medianMs - floor.medianMs,
					limitMs: limit.limitMs,
					allowanceMs: limit.allowanceMs,
					firstContentLimitMs: limit.firstContentLimitMs,
					exception: limit.exception,
				})
				await testInfo.attach('performance-' + target.name + '.json', {
					body: JSON.stringify({
						...report(final),
						passed: verdict.passed,
						firstReading: verdict.second ? report(verdict.first) : null,
					}, null, 2),
					contentType: 'application/json',
				})
				if (!verdict.passed) {
					throw new Error(formatRecheckFailure(verdict.first, verdict.second))
				}
			})
		}
	})
	return budget
}

module.exports = {
	PAGE_TARGET_MS,
	FLOOR_ALLOWANCE_MS,
	FIRST_CONTENT_TARGET_MS,
	FLOOR_PATH,
	API_TARGET_MS,
	BUDGET_FILE,
	DEFAULT_READY,
	BUSY_SELECTOR,
	IGNORED_REQUESTS,
	findBudgetFile,
	validateBudget,
	loadBudget,
	pageLimit,
	median,
	isTracked,
	measureLoad,
	usableRecorder,
	awaitUsableInPage,
	measurePage,
	readPaintsInPage,
	PAINT_RECORDER,
	measureFloor,
	withinLimits,
	formatSummary,
	formatFailure,
	judgeWithRecheck,
	formatRecheckFailure,
	definePerformanceSpec,
}
