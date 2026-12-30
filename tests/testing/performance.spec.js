/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Proof for `@conduction/nextcloud-vue/testing/performance`: the budget file
 * is validated, limits scale with the run's budget, and a load is measured to
 * the moment the page is ready AND its fetches have settled, on a scripted
 * page with a fake clock.
 */

import fs from 'fs'
import os from 'os'
import path from 'path'
import {
	awaitUsableInPage,
	BUDGET_FILE,
	definePerformanceSpec,
	findBudgetFile,
	formatFailure,
	formatRecheckFailure,
	formatSummary,
	isTracked,
	judgeWithRecheck,
	loadBudget,
	measureFloor,
	measureLoad,
	measurePage,
	median,
	pageLimit,
	PAINT_RECORDER,
	readPaintsInPage,
	usableRecorder,
	validateBudget,
	withinLimits,
} from '../../testing/performance.js'

const VALID = {
	app: 'dossiq',
	pages: [
		{ name: 'Cases', path: '/index.php/apps/dossiq/cases' },
		{ name: 'Inbox', path: '/index.php/apps/dossiq/inbox', ready: '[data-testid="inbox"]' },
	],
	exceptions: [
		{ page: 'Inbox', budgetMs: 600, reason: 'Inbox list waits on the mail index (perf-server)', expires: '2026-12-31' },
		{ request: 'GET /index.php/apps/openregister/api/objects/*', budgetMs: 250, reason: 'Unindexed search, fix in flight', expires: '2026-12-31' },
	],
}

/**
 * A fake request.
 *
 * @param {string} url URL.
 * @param {string} [type] Resource type.
 * @return {object}
 */
function request(url, type = 'fetch') {
	return { url: () => url, method: () => 'GET', resourceType: () => type }
}

/**
 * A scripted page on a fake clock. `timeline[t]` is the change at time t:
 * `{ ready, busy, start: [requests], finish: [requests] }`. Every
 * `waitForTimeout` advances the clock and fires the scripted events. The
 * events at time 0 fire once `goto` has committed, as a real document's do;
 * `timeline.navigating.start` fires while `goto` runs (the previous
 * document's requests).
 *
 * @param {object} timeline Changes keyed by ms since navigation.
 * @return {{page: object, clock: () => number}}
 */
function scriptedPage(timeline) {
	let now = 1000
	const handlers = { request: [], requestfinished: [], requestfailed: [] }
	const fire = (event, req) => handlers[event].forEach((h) => h(req))
	const tick = () => {
		const state = timeline[now - 1000] || {}
		;(state.start || []).forEach((r) => fire('request', r))
		;(state.finish || []).forEach((r) => fire('requestfinished', r))
		return state
	}
	let current = {}
	let committed = true
	const page = {
		on: (event, h) => handlers[event].push(h),
		off: (event, h) => {
			handlers[event] = handlers[event].filter((x) => x !== h)
		},
		goto: async () => {
			const previous = (timeline.navigating && timeline.navigating.start) || []
			previous.forEach((r) => fire('request', r))
			committed = false
		},
		evaluate: async () => {
			if (!committed) {
				committed = true
				current = tick()
			}
			return { ready: Boolean(current.ready), busy: Boolean(current.busy) }
		},
		waitForTimeout: async (ms) => {
			now += ms
			current = { ...current, ...tick() }
		},
	}
	return { page, clock: () => now }
}

describe('validateBudget', () => {
	it('accepts a complete declaration', () => {
		expect(validateBudget(VALID)).toEqual([])
	})

	it('requires an app, at least one page and paths that start with /', () => {
		const problems = validateBudget({ app: '', pages: [{ name: 'A', path: 'apps/x' }] })
		expect(problems).toEqual(expect.arrayContaining([
			'"app" must name the app id',
			'pages[0] ("A") needs a "path" starting with /',
		]))
		expect(validateBudget({ app: 'x', pages: [] })).toContain('"pages" must list at least one main page')
	})

	it('refuses an exception without a reason, an expiry, or a known page', () => {
		const problems = validateBudget({
			app: 'x',
			pages: [{ name: 'A', path: '/a' }],
			exceptions: [{ page: 'B', budgetMs: 500, reason: '', expires: 'soon' }],
		})
		expect(problems).toEqual([
			'exceptions[0] names page "B", which is not in "pages"',
			'exceptions[0] needs a "reason" that says why',
			'exceptions[0] needs an "expires" date as YYYY-MM-DD',
		])
	})
})

describe('pageLimit', () => {
	const now = new Date('2026-11-24T12:00:00Z')

	it('holds a page to the run budget, 300 ms by default', () => {
		expect(pageLimit(VALID, 'Cases', { env: {}, now }).limitMs).toBe(300)
		expect(pageLimit(VALID, 'Cases', { env: { PERF_PAGE_BUDGET_MS: '1000' }, now }).limitMs).toBe(1000)
	})

	it('scales an exception by the same factor as the run budget', () => {
		expect(pageLimit(VALID, 'Inbox', { env: {}, now }).limitMs).toBe(600)
		expect(pageLimit(VALID, 'Inbox', { env: { PERF_PAGE_BUDGET_MS: '1000' }, now }).limitMs).toBe(2000)
	})

	it('drops an expired exception and reports it', () => {
		const limit = pageLimit(VALID, 'Inbox', { env: {}, now: new Date('2027-01-01T00:00:00Z') })
		expect(limit.limitMs).toBe(300)
		expect(limit.expired.expires).toBe('2026-12-31')
	})
})

describe('pageLimit with a floor (speed rule of 27 Nov 2026)', () => {
	const now = new Date('2026-11-27T00:00:00Z')

	it('allows a page the floor plus 150 ms and holds first content to 300 ms', () => {
		const limit = pageLimit(VALID, 'Cases', { env: {}, now, floorMs: 566 })
		expect(limit).toMatchObject({ floorMs: 566, allowanceMs: 150, limitMs: 716, firstContentLimitMs: 300 })
	})

	it('scales the allowance and the first-content target with the run budget, not the floor', () => {
		const limit = pageLimit(VALID, 'Cases', { env: { PERF_PAGE_BUDGET_MS: '1000' }, now, floorMs: 900 })
		expect(limit).toMatchObject({ allowanceMs: 500, limitMs: 1400, firstContentLimitMs: 1000 })
	})

	it('lets an exception replace the allowance over the floor', () => {
		expect(pageLimit(VALID, 'Inbox', { env: {}, now, floorMs: 500 })).toMatchObject({ allowanceMs: 600, limitMs: 1100 })
	})
})

describe('withinLimits, formatSummary and formatFailure with a floor', () => {
	const limit = { floorMs: 566, allowanceMs: 150, limitMs: 716, firstContentLimitMs: 300, expired: null }
	const result = (medianMs, firstContentMs) => ({
		name: 'Workspace',
		path: '/w',
		loads: [medianMs],
		medianMs,
		firstContent: firstContentMs === null ? [] : [firstContentMs],
		firstContentMs,
		failure: null,
		slowest: [],
	})

	it('passes only when the total and the first content are both inside their limits', () => {
		expect(withinLimits(result(700, 280), limit)).toBe(true)
		expect(withinLimits(result(790, 280), limit)).toBe(false)
		expect(withinLimits(result(700, 420), limit)).toBe(false)
	})

	it('judges the total alone when the browser reports no paint', () => {
		expect(withinLimits(result(700, null), limit)).toBe(true)
	})

	it('reports floor, total, total minus floor and first useful content', () => {
		expect(formatSummary(result(790, 420), limit)).toBe('Workspace: floor 566 ms, total 790 ms, total - floor +224 ms (limit +150), first useful content 420 ms (limit 300)')
	})

	it('names each limit that failed', () => {
		const text = formatFailure(result(790, 420), limit)
		expect(text).toContain('loaded in 790 ms (median of 790 ms), 224 ms over the 566 ms Nextcloud floor; a page may add at most 150 ms')
		expect(text).toContain('first useful content at 420 ms (median of 420 ms), over the 300 ms target')
	})
})

describe('measureFloor', () => {
	it('takes PERF_FLOOR_MS instead of measuring', async () => {
		const floor = await measureFloor({}, { env: { PERF_FLOOR_MS: '540' } })
		expect(floor).toMatchObject({ medianMs: 540, source: 'PERF_FLOOR_MS', path: '/index.php/apps/dashboard/' })
	})

	it('measures the floor page once per worker and shares the result', async () => {
		let gotos = 0
		let clockNow = 0
		let readyAt = 0
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => {
				gotos++
				readyAt = clockNow + 400
			},
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
		}
		const env = { PERF_FLOOR_PATH: '/index.php/apps/floor-test/' }
		const first = await measureFloor(page, { env, runs: 3, clock: () => clockNow })
		const second = await measureFloor(page, { env, runs: 3, clock: () => clockNow })
		expect(first).toMatchObject({ path: '/index.php/apps/floor-test/', source: 'measured', failure: null })
		expect(first.medianMs).toBe(400)
		expect(second).toBe(first)
		// Two priming loads and three measured loads, once.
		expect(gotos).toBe(5)
	})
})

describe('a page with its own floor', () => {
	it('accepts a floor path in budget.json and refuses one that is not a path', () => {
		const ok = { app: 'x', pages: [{ name: 'Settings', path: '/index.php/settings/admin/x', floor: '/index.php/settings/admin/sharing' }] }
		expect(validateBudget(ok)).toEqual([])
		const bad = { app: 'x', pages: [{ name: 'Settings', path: '/index.php/settings/admin/x', floor: 'settings/admin/sharing' }] }
		expect(validateBudget(bad)).toEqual(['pages[0] ("Settings") has a "floor" that is not a path starting with /'])
	})

	it('measures the page floor even when PERF_FLOOR_MS stands for the Dashboard', async () => {
		const gotos = []
		let clockNow = 0
		let readyAt = 0
		const page = {
			on: () => {},
			off: () => {},
			goto: async (url) => {
				gotos.push(url)
				readyAt = clockNow + 500
			},
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
		}
		const env = { PERF_FLOOR_MS: '540', PERF_FLOOR_PATH: '/index.php/apps/dashboard/' }
		const floor = await measureFloor(page, { env, runs: 3, clock: () => clockNow, floorPath: '/index.php/settings/admin/sharing-own' })
		expect(floor).toMatchObject({ path: '/index.php/settings/admin/sharing-own', source: 'measured', medianMs: 500, failure: null })
		expect(gotos.every((url) => url.endsWith('/index.php/settings/admin/sharing-own'))).toBe(true)
		const dashboard = await measureFloor(page, { env })
		expect(dashboard).toMatchObject({ medianMs: 540, source: 'PERF_FLOOR_MS' })
	})
})

describe('measureFloor across worker restarts', () => {
	it('reuses the floor a previous worker of the run stored in the cache directory', async () => {
		const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-floor-'))
		const env = { PERF_FLOOR_PATH: '/index.php/apps/floor-shared/' }
		const stored = { path: env.PERF_FLOOR_PATH, medianMs: 612, loads: [600, 612, 640], firstContentMs: 280, source: 'measured', failure: null }
		fs.writeFileSync(path.join(cacheDir, '.perf-floor-_index_php_apps_floor_shared_.json'), JSON.stringify(stored))
		const page = {
			goto: async () => {
				throw new Error('must not measure')
			},
		}
		expect(await measureFloor(page, { env, cacheDir })).toEqual(stored)
	})

	it('stores a measured floor for the next worker of the run', async () => {
		const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-floor-'))
		let clockNow = 0
		let readyAt = 0
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => {
				readyAt = clockNow + 300
			},
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => {
				clockNow += ms
			},
		}
		const env = { PERF_FLOOR_PATH: '/index.php/apps/floor-store/' }
		const floor = await measureFloor(page, { env, runs: 3, clock: () => clockNow, cacheDir })
		await new Promise((resolve) => setTimeout(resolve, 0))
		const file = path.join(cacheDir, '.perf-floor-_index_php_apps_floor_store_.json')
		expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual(floor)
	})
})

describe('measureLoad paint times', () => {
	it('reports the last LCP inside the main region as the first useful content', async () => {
		const { page, clock } = scriptedPage({ 0: { ready: true } })
		const scripts = []
		page.addInitScript = async (script) => {
			scripts.push(script)
		}
		const evaluate = page.evaluate
		page.evaluate = async (fn, arg) => (typeof arg === 'string'
			? { firstContentMs: 280, lcpMs: 310, fcpMs: 200 }
			: evaluate(fn, arg))
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(scripts.filter((script) => script === PAINT_RECORDER)).toHaveLength(1)
		expect(result).toMatchObject({ usableMs: 0, firstContentMs: 280, lcpMs: 310, fcpMs: 200 })
		await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(scripts.filter((script) => script === PAINT_RECORDER)).toHaveLength(1)
	})

	it('reports no paint times on a page without addInitScript', async () => {
		const { page, clock } = scriptedPage({ 0: { ready: true } })
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(result.firstContentMs).toBeNull()
	})
})

describe('first useful content: the first frame after the main region\'s largest element is attached', () => {
	let main
	let outside
	const ownGetEntriesByName = performance.getEntriesByName
	beforeAll(() => {
		performance.getEntriesByName = () => []
	})
	afterAll(() => {
		performance.getEntriesByName = ownGetEntriesByName
	})
	beforeEach(() => {
		document.body.innerHTML = '<div id="outside"><p>Header</p></div><main id="main"><section><h2>Schemas</h2></section></main>'
		main = document.getElementById('main')
		main.getBoundingClientRect = () => ({ width: 800, height: 600 })
		outside = document.querySelector('#outside p')
	})
	afterEach(() => {
		delete window.__cnPerfPaint
	})

	it('times the frame after the change that attached the element, with its LCP beside it', () => {
		const heading = main.querySelector('h2')
		const attached = new WeakMap([[main.querySelector('section'), { frame: 181.6 }]])
		window.__cnPerfPaint = { lcp: [{ t: 300, el: outside }, { t: 433.2, el: heading }], attached }
		expect(readPaintsInPage('#main')).toMatchObject({ firstContentMs: 182, firstContentSource: 'main frame', mainLcpMs: 433, lcpMs: 433 })
	})

	it('takes the later frame when the element\'s text arrived after the element', () => {
		const heading = main.querySelector('h2')
		const attached = new WeakMap([[heading, { frame: 120 }], [heading.firstChild, { frame: 260 }]])
		window.__cnPerfPaint = { lcp: [{ t: 400, el: heading }], attached }
		expect(readPaintsInPage('#main').firstContentMs).toBe(260)
	})

	it('falls back to the LCP time when no attach was recorded for the element', () => {
		const heading = main.querySelector('h2')
		window.__cnPerfPaint = { lcp: [{ t: 410.4, el: heading }], attached: new WeakMap() }
		expect(readPaintsInPage('#main')).toMatchObject({ firstContentMs: 410, firstContentSource: 'main lcp', mainLcpMs: 410 })
	})

	it('ignores a change whose frame has not run', () => {
		const heading = main.querySelector('h2')
		window.__cnPerfPaint = { lcp: [{ t: 410, el: heading }], attached: new WeakMap([[heading, { frame: null }]]) }
		expect(readPaintsInPage('#main').firstContentSource).toBe('main lcp')
	})

	it('uses the page\'s largest element when the main region has no LCP candidate', () => {
		const attached = new WeakMap([[outside, { frame: 90 }]])
		window.__cnPerfPaint = { lcp: [{ t: 150, el: outside }], attached }
		expect(readPaintsInPage('#main')).toMatchObject({ firstContentMs: 90, firstContentSource: 'page frame', lcpMs: 150 })
	})

	it('with a cutoff, counts only candidates attached by the time the page was usable', () => {
		const section = main.querySelector('section')
		const late = document.createElement('p')
		late.textContent = 'A late, larger line'
		main.appendChild(late)
		const attached = new WeakMap([[section, { frame: 180 }], [late, { frame: 900 }]])
		window.__cnPerfPaint = { lcp: [{ t: 433, el: section }, { t: 1010, el: late }], attached }
		expect(readPaintsInPage('#main')).toMatchObject({ firstContentMs: 900, mainLcpMs: 1010 })
		expect(readPaintsInPage(['#main', 600])).toMatchObject({ firstContentMs: 180, firstContentSource: 'main frame', mainLcpMs: 433, lcpMs: 433 })
	})

	it('with a cutoff, keeps the last candidate attached in time even when its LCP entry is presented after it', () => {
		const section = main.querySelector('section')
		const heading = main.querySelector('h2')
		const attached = new WeakMap([[section, { frame: 180 }], [heading.firstChild, { frame: 540 }]])
		window.__cnPerfPaint = { lcp: [{ t: 433, el: section }, { t: 760, el: heading }], attached }
		expect(readPaintsInPage(['#main', 600])).toMatchObject({ firstContentMs: 540, mainLcpMs: 760 })
	})

	it('reports nothing without the recorder or an LCP', () => {
		expect(readPaintsInPage('#main')).toMatchObject({ firstContentMs: null, lcpMs: null })
		window.__cnPerfPaint = { lcp: [], attached: new WeakMap() }
		expect(readPaintsInPage('#main').firstContentMs).toBeNull()
	})

	it('records the frame after a node is put into the document', async () => {
		const { page, clock } = scriptedPage({ 0: { ready: true } })
		const scripts = []
		page.addInitScript = async (script) => {
			scripts.push(script)
		}
		page.evaluate = async () => ({ ready: true, busy: false })
		await measureLoad(page, '/x', { clock, quietMs: 100 })
		// eslint-disable-next-line no-eval
		window.eval(scripts[0])
		const node = document.createElement('div')
		document.body.appendChild(node)
		await new Promise((resolve) => setTimeout(resolve, 60))
		expect(Number.isFinite(window.__cnPerfPaint.attached.get(node).frame)).toBe(true)
	})
})

describe('findBudgetFile and loadBudget', () => {
	it('finds tests/performance/budget.json from a subdirectory of the app', () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-'))
		fs.mkdirSync(path.join(root, 'tests', 'performance'), { recursive: true })
		fs.mkdirSync(path.join(root, 'tests', 'e2e'), { recursive: true })
		fs.writeFileSync(path.join(root, BUDGET_FILE), JSON.stringify(VALID))
		expect(findBudgetFile({ cwd: path.join(root, 'tests', 'e2e'), env: {} })).toBe(path.join(root, BUDGET_FILE))
		expect(loadBudget({ cwd: root, env: {} }).pages).toHaveLength(2)
	})

	it('throws on an invalid file, naming every problem', () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-'))
		const file = path.join(root, 'budget.json')
		fs.writeFileSync(file, JSON.stringify({ app: 'x', pages: [] }))
		expect(() => loadBudget({ file, env: {} })).toThrow('"pages" must list at least one main page')
	})
})

describe('isTracked', () => {
	it('counts fetch and XHR, not documents or heartbeats', () => {
		expect(isTracked(request('/apps/dossiq/api/cases'))).toBe(true)
		expect(isTracked(request('/apps/dossiq/api/cases', 'xhr'))).toBe(true)
		expect(isTracked(request('/apps/dossiq/js/main.js', 'script'))).toBe(false)
		expect(isTracked(request('/index.php/apps/user_status/api/v1/heartbeat'))).toBe(false)
	})
})

describe('measureLoad', () => {
	it('ends at the last fetch when the landmark was already visible', async () => {
		const cases = request('/api/cases')
		const { page, clock } = scriptedPage({
			0: { ready: false, start: [cases] },
			50: { ready: true },
			120: { finish: [cases] },
		})
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(result.usableMs).toBe(120)
		expect(result.requests).toEqual([{ method: 'GET', url: '/api/cases', ms: 120 }])
	})

	it('waits for a loading indicator to go away', async () => {
		const { page, clock } = scriptedPage({ 0: { ready: true, busy: true }, 200: { busy: false } })
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(result.usableMs).toBe(200)
	})

	it('restarts the quiet window when a fetch starts inside it', async () => {
		const late = request('/api/late')
		const { page, clock } = scriptedPage({ 0: { ready: true }, 60: { start: [late] }, 300: { finish: [late] } })
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(result.usableMs).toBe(300)
	})

	it('gives up at the timeout and names what is still pending', async () => {
		const stuck = request('/api/stuck')
		const { page, clock } = scriptedPage({ 0: { ready: true, start: [stuck] } })
		const result = await measureLoad(page, '/x', { clock, timeoutMs: 500 })
		expect(result.usableMs).toBeNull()
		expect(result.pending).toEqual(['GET /api/stuck'])
	})

	it('does not wait for a request the previous document left in flight', async () => {
		const orphan = request('/index.php/apps/openregister/api/v1/objects/dossiq/case?_limit=2')
		const { page, clock } = scriptedPage({ navigating: { start: [orphan] }, 0: { ready: true } })
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(result.usableMs).not.toBeNull()
		expect(result.pending).toEqual([])
	})
})

describe('measurePage and formatFailure', () => {
	it('primes twice by default, measures each run and reports the median', async () => {
		let loads = 0
		let clockNow = 0
		const durations = [900, 400, 210, 260, 230]
		let readyAt = 0
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => { readyAt = clockNow + durations[loads++] },
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
		}
		const result = await measurePage(page, VALID.pages[0], { runs: 3, clock: () => clockNow, quietMs: 0 })
		expect(loads).toBe(5)
		expect(result.loads).toEqual([210, 260, 230])
		expect(result.medianMs).toBe(230)
	})

	it('measures ten warm loads when no run count is given, after the primes', async () => {
		let loads = 0
		let clockNow = 0
		let readyAt = 0
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => { readyAt = clockNow + 100 + loads++ },
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
		}
		const result = await measurePage(page, VALID.pages[0], { clock: () => clockNow, quietMs: 0 })
		expect(loads).toBe(12)
		expect(result.loads).toHaveLength(10)
	})

	it('takes the primes count from the options', async () => {
		let loads = 0
		let clockNow = 0
		let readyAt = 0
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => {
				readyAt = clockNow + 100
				loads++
			},
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
		}
		await measurePage(page, VALID.pages[0], { runs: 3, primes: 1, clock: () => clockNow, quietMs: 0 })
		expect(loads).toBe(4)
	})

	it('writes the measured loads and the slowest requests into the failure', () => {
		const text = formatFailure(
			{ name: 'Cases', path: '/c', loads: [410, 380, 420], medianMs: 410, failure: null, slowest: [{ ms: 290, method: 'GET', url: '/api/cases' }] },
			{ limitMs: 300, expired: null },
		)
		expect(text).toContain('usable in 410 ms (median of 410, 380, 420 ms), over its 300 ms budget')
		expect(text).toContain('290 ms  GET /api/cases')
	})
})

describe('median', () => {
	it('takes the middle value, or the mean of the two middle values', () => {
		expect(median([3, 1, 2])).toBe(2)
		expect(median([4, 1, 2, 3])).toBe(3)
	})
})

describe('definePerformanceSpec', () => {
	it('declares one test per page inside one describe block', () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-'))
		const file = path.join(root, 'budget.json')
		fs.writeFileSync(file, JSON.stringify(VALID))
		const titles = []
		const test = (title) => titles.push(title)
		test.describe = (title, body) => {
			titles.push(title)
			body()
		}
		definePerformanceSpec(test, { file, env: {} })
		expect(titles).toEqual([
			'performance budget (ADR-124)',
			'Cases is usable within its budget',
			'Inbox is usable within its budget',
		])
	})

	it('turns tracing off for the measured tests, so the trace recorder does not land in the number', () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-'))
		const file = path.join(root, 'budget.json')
		fs.writeFileSync(file, JSON.stringify(VALID))
		// Playwright refuses `use({ trace })` inside a describe group, so it must come before it.
		const calls = []
		let inDescribe = false
		const test = () => {}
		test.describe = (title, body) => {
			inDescribe = true
			calls.push('describe')
			body()
			inDescribe = false
		}
		test.use = (fixtures) => calls.push({ fixtures, inDescribe })
		definePerformanceSpec(test, { file, env: {} })
		expect(calls).toEqual([{ fixtures: { trace: 'off' }, inDescribe: false }, 'describe'])
	})

	it('marks the app\'s optional setup wizard as closed before the first load', async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-'))
		const file = path.join(root, 'budget.json')
		fs.writeFileSync(file, JSON.stringify(VALID))
		const bodies = []
		const test = (title, body) => bodies.push(body)
		test.describe = (title, body) => body()
		test.setTimeout = () => {}
		definePerformanceSpec(test, { file, env: { PERF_FLOOR_MS: '500' } })
		const seeds = []
		const page = {
			addInitScript: async (fn, arg) => {
				if (arg && arg.prefix) {
					seeds.push(arg.prefix + arg.ids.join(','))
				}
			},
			evaluate: async () => 0,
			on: () => {},
			off: () => {},
			goto: async () => { throw new Error('no browser here') },
		}
		await expect(bodies[0]({ page }, { annotations: [], attach: async () => {} })).rejects.toThrow()
		expect(seeds).toContain('cn-setup-wizard-dismissed:' + VALID.app)
	})
})

describe('a restyled core page judged without its app (Ruben, 28 Nov 2026)', () => {
	const now = new Date('2026-11-28T00:00:00Z')

	it('accepts an app id in "floorWithout" and refuses anything else', () => {
		const ok = { app: 'x', pages: [{ name: 'Files', path: '/index.php/apps/files/', floorWithout: 'thematiq' }] }
		expect(validateBudget(ok)).toEqual([])
		const bad = { app: 'x', pages: [{ name: 'Files', path: '/index.php/apps/files/', floorWithout: '../thematiq' }] }
		expect(validateBudget(bad)).toEqual(['pages[0] ("Files") has a "floorWithout" that is not an app id'])
	})

	it('holds first content to the own floor page\'s first content plus 150 ms, never under 300 ms', () => {
		expect(pageLimit(VALID, 'Cases', { env: {}, now, floorMs: 600, floorFirstContentMs: 712 }))
			.toMatchObject({ firstContentLimitMs: 862, floorFirstContentMs: 712, limitMs: 750 })
		expect(pageLimit(VALID, 'Cases', { env: {}, now, floorMs: 600, floorFirstContentMs: 90 }))
			.toMatchObject({ firstContentLimitMs: 300 })
		expect(pageLimit(VALID, 'Cases', { env: { PERF_PAGE_BUDGET_MS: '1000' }, now, floorMs: 600, floorFirstContentMs: 712 }))
			.toMatchObject({ firstContentLimitMs: 1212 })
		expect(pageLimit(VALID, 'Cases', { env: {}, now, floorMs: 600 })).toMatchObject({ firstContentLimitMs: 300, floorFirstContentMs: null })
	})

	it('lets a page exception carry its own first-content allowance over the own floor page (WSP4)', () => {
		const budget = { ...VALID, exceptions: [{ ...VALID.exceptions[0], firstContentAllowanceMs: 700 }, VALID.exceptions[1]] }
		expect(validateBudget(budget)).toEqual([])
		expect(pageLimit(budget, 'Inbox', { env: {}, now, floorMs: 600, floorFirstContentMs: 232 }))
			.toMatchObject({ firstContentLimitMs: 932, limitMs: 1200 })
		expect(pageLimit(budget, 'Inbox', { env: { PERF_PAGE_BUDGET_MS: '1000' }, now, floorMs: 600, floorFirstContentMs: 232 }))
			.toMatchObject({ firstContentLimitMs: 232 + 2333 })
		expect(pageLimit(budget, 'Inbox', { env: {}, now, floorMs: 600 })).toMatchObject({ firstContentLimitMs: 300 })
		expect(pageLimit(budget, 'Cases', { env: {}, now, floorMs: 600, floorFirstContentMs: 232 })).toMatchObject({ firstContentLimitMs: 382 })
		expect(pageLimit(budget, 'Inbox', { env: {}, now: new Date('2027-01-01T00:00:00Z'), floorMs: 600, floorFirstContentMs: 232 }))
			.toMatchObject({ firstContentLimitMs: 382 })
	})

	it('refuses a first-content allowance that is not a positive integer or sits on a request exception', () => {
		const bad = { ...VALID, exceptions: [{ ...VALID.exceptions[0], firstContentAllowanceMs: 0 }, { ...VALID.exceptions[1], firstContentAllowanceMs: 500 }] }
		expect(validateBudget(bad)).toEqual([
			'exceptions[0] needs a positive integer "firstContentAllowanceMs"',
			'exceptions[1] has a "firstContentAllowanceMs", which only a "page" exception may carry',
		])
	})

	it('names the floor page\'s own first content when a page is over it', () => {
		const limit = { floorMs: 600, allowanceMs: 150, limitMs: 750, firstContentLimitMs: 862, floorFirstContentMs: 712, expired: null }
		const result = { name: 'Settings', path: '/s', loads: [700], medianMs: 700, firstContent: [900], firstContentMs: 900, failure: null, slowest: [] }
		expect(withinLimits(result, limit)).toBe(false)
		expect(formatFailure(result, limit)).toContain('over the 862 ms target (the floor page showed its own at 712 ms)')
	})

	it('switches the app off for the floor, measures the same page and switches it on again', async () => {
		const calls = []
		let clockNow = 0
		let readyAt = 0
		const response = { ok: () => true, status: () => 200 }
		const page = {
			on: () => {},
			off: () => {},
			goto: async (url) => {
				calls.push('goto ' + url)
				readyAt = clockNow + 400
			},
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
			request: {
				delete: async (url, { headers }) => {
					calls.push('off ' + url + ' ' + headers['OCS-APIREQUEST'])
					return response
				},
				post: async (url) => {
					calls.push('on ' + url)
					return response
				},
			},
		}
		const floor = await measureFloor(page, { env: {}, runs: 3, clock: () => clockNow, floorPath: '/index.php/apps/files-x/', withoutApp: 'thematiq' })
		expect(floor).toMatchObject({ path: '/index.php/apps/files-x/', withoutApp: 'thematiq', medianMs: 400, failure: null, source: 'measured' })
		expect(calls[0]).toBe('off /ocs/v2.php/cloud/apps/thematiq?format=json true')
		expect(calls[calls.length - 1]).toBe('on /ocs/v2.php/cloud/apps/thematiq?format=json')
		expect(calls.slice(1, -1).every((c) => c.startsWith('goto') && c.endsWith('/index.php/apps/files-x/'))).toBe(true)
		const again = await measureFloor(page, { env: {}, floorPath: '/index.php/apps/files-x/', withoutApp: 'thematiq' })
		expect(again).toBe(floor)
	})

	it('switches the app on again when the floor measurement throws', async () => {
		const calls = []
		const response = { ok: () => true, status: () => 200 }
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => { throw new Error('boom') },
			evaluate: async () => ({ ready: false, busy: false }),
			waitForTimeout: async () => {},
			request: {
				delete: async () => {
					calls.push('off')
					return response
				},
				post: async () => {
					calls.push('on')
					return response
				},
			},
		}
		await measureFloor(page, { env: {}, runs: 1, floorPath: '/index.php/apps/files-y/', withoutApp: 'thematiq' }).catch(() => {})
		expect(calls).toEqual(['off', 'on'])
	})
})

describe('PAINT_RECORDER', () => {
	let frames
	let now
	const ownRaf = window.requestAnimationFrame
	const ownNow = performance.now
	// Every recorder installed by earlier evals still observes the document; run what they queued.
	const runFrames = (time) => frames.splice(0).forEach((cb) => cb(time))

	beforeEach(async () => {
		frames = []
		now = 0
		window.requestAnimationFrame = (cb) => frames.push(cb)
		performance.now = () => now
		delete window.__cnPerfPaint
		document.body.innerHTML = '<main id="main"></main>'
		// eslint-disable-next-line no-eval
		window.eval(PAINT_RECORDER)
		await new Promise((resolve) => setTimeout(resolve, 0))
		frames = []
	})
	afterEach(() => {
		window.requestAnimationFrame = ownRaf
		performance.now = ownNow
		delete window.__cnPerfPaint
	})

	it('times the frame after an attach when its callback runs, not by the frame timestamp a long task left behind', async () => {
		const section = document.createElement('section')
		now = 470
		document.getElementById('main').appendChild(section)
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(frames.length).toBeGreaterThan(0)
		// The frame was begun at 291 ms, before a long task; its callback runs at 555 ms, after the attach at 470.
		now = 555
		runFrames(291)
		expect(window.__cnPerfPaint.attached.get(section).frame).toBe(555)
	})

	it('records text changes to an attached node', async () => {
		const p = document.createElement('p')
		p.textContent = 'one'
		document.getElementById('main').appendChild(p)
		await new Promise((resolve) => setTimeout(resolve, 0))
		now = 100
		runFrames(90)
		p.firstChild.data = 'two'
		await new Promise((resolve) => setTimeout(resolve, 0))
		now = 260
		runFrames(240)
		expect(window.__cnPerfPaint.attached.get(p).frame).toBe(100)
		expect(window.__cnPerfPaint.attached.get(p.firstChild).frame).toBe(260)
	})
})

describe('usable is timed in the page, not by the test\'s polling (WSP3, 13 Dec 2026)', () => {
	const CONFIG = { key: 'main|100', ready: '#main', busy: '.icon-loading', quietMs: 100, ignored: ['/heartbeat(\\?|$)'] }
	let frames
	let now
	let ownFetch
	const ownRaf = window.requestAnimationFrame
	const ownNow = performance.now
	const flush = () => new Promise((resolve) => jest.requireActual('timers').setImmediate(resolve))
	const frame = async (at) => {
		await flush()
		now = at
		frames.splice(0).forEach((cb) => cb(at))
	}
	const advance = async (to) => {
		await flush()
		const step = to - now
		now = to
		jest.advanceTimersByTime(step)
		await flush()
	}
	const store = () => window.__cnPerfUsable[CONFIG.key]
	const mainBox = (box) => {
		document.getElementById('main').getBoundingClientRect = () => box
	}

	beforeEach(() => {
		jest.useFakeTimers({ doNotFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setImmediate', 'queueMicrotask', 'nextTick'] })
		frames = []
		now = 0
		window.requestAnimationFrame = (cb) => frames.push(cb)
		performance.now = () => now
		ownFetch = window.fetch
		document.body.innerHTML = '<main id="main"></main>'
		mainBox({ width: 0, height: 0 })
		delete window.__cnPerfUsable
		delete window.__cnPerfNet
	})
	afterEach(() => {
		jest.useRealTimers()
		window.requestAnimationFrame = ownRaf
		performance.now = ownNow
		window.fetch = ownFetch
		delete window.__cnPerfUsable
		delete window.__cnPerfNet
	})

	it('dates usable to the DOM change that made the page ready, not to the frame that saw it', async () => {
		usableRecorder(CONFIG)
		await frame(16)
		now = 240
		document.getElementById('main').appendChild(document.createElement('section'))
		mainBox({ width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800 })
		await frame(290)
		expect(store().since).toBe(240)
		await advance(340)
		expect(store().usableAt).toBe(240)
		await expect(awaitUsableInPage([CONFIG.key, 1000])).resolves.toMatchObject({ recorder: true, usableMs: 240 })
	})

	it('waits for the page\'s fetches: usable when the last one ended', async () => {
		const answers = []
		window.fetch = () => new Promise((resolve) => answers.push(resolve))
		usableRecorder(CONFIG)
		mainBox({ width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800 })
		now = 50
		window.fetch('/apps/launchpad/api/dashboards')
		// A heartbeat never settles by design and does not count.
		window.fetch('/index.php/heartbeat')
		await frame(60)
		expect(store().looks).toBe(false)
		now = 420
		answers[0]({ ok: true })
		await flush()
		expect(store().since).toBe(420)
		await advance(600)
		expect(store().usableAt).toBe(420)
	})

	it('restarts the quiet window when a fetch starts inside it', async () => {
		const answers = []
		window.fetch = () => new Promise((resolve) => answers.push(resolve))
		usableRecorder(CONFIG)
		mainBox({ width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800 })
		await frame(100)
		expect(store().since).toBe(100)
		now = 150
		window.fetch('/apps/launchpad/api/widgets')
		await advance(260)
		expect(store().usableAt).toBeNull()
		now = 300
		answers[0]({ ok: true })
		await flush()
		await advance(400)
		expect(store().usableAt).toBe(300)
	})

	it('holds while a loading indicator is on screen', async () => {
		document.body.innerHTML = '<main id="main"><span class="icon-loading"></span></main>'
		mainBox({ width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800 })
		document.querySelector('.icon-loading').getBoundingClientRect = () => ({ width: 32, height: 32, top: 10, left: 10, bottom: 42, right: 42 })
		usableRecorder(CONFIG)
		await frame(100)
		await advance(300)
		expect(store().usableAt).toBeNull()
		now = 330
		document.querySelector('.icon-loading').remove()
		await frame(350)
		await advance(450)
		expect(store().usableAt).toBe(330)
	})

	it('answers without a recorder, and times out with null', async () => {
		await expect(awaitUsableInPage(['other|100', 10])).resolves.toEqual({ recorder: false })
		usableRecorder(CONFIG)
		const pending = awaitUsableInPage([CONFIG.key, 500])
		jest.advanceTimersByTime(500)
		await expect(pending).resolves.toEqual({ recorder: true, usableMs: null })
	})

	it('measureLoad takes the page\'s own time and does not poll', async () => {
		const scripts = []
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => {},
			addInitScript: async (script, arg) => {
				scripts.push({ script, arg })
			},
			evaluate: async (fn, arg) => {
				if (fn === awaitUsableInPage) {
					return { recorder: true, usableMs: 512.4 }
				}
				return typeof arg === 'string' || Array.isArray(arg) ? { firstContentMs: 300, lcpMs: 320, fcpMs: 200 } : undefined
			},
			waitForTimeout: jest.fn(async () => {}),
		}
		const result = await measureLoad(page, '/x', { clock: () => 0, quietMs: 100 })
		expect(result).toMatchObject({ usableMs: 512, usableSource: 'page', firstContentMs: 300 })
		expect(page.waitForTimeout).not.toHaveBeenCalled()
		const recorder = scripts.find((entry) => entry.script === usableRecorder)
		expect(recorder.arg).toMatchObject({ key: 'main, [role="main"]|100', ready: 'main, [role="main"]', quietMs: 100 })
		await measureLoad(page, '/x', { clock: () => 0, quietMs: 100 })
		expect(scripts.filter((entry) => entry.script === usableRecorder)).toHaveLength(1)
	})

	it('measureLoad falls back to polling when the document has no recorder', async () => {
		const { page, clock } = scriptedPage({ 0: { ready: true } })
		page.addInitScript = async () => {}
		const result = await measureLoad(page, '/x', { clock, quietMs: 100 })
		expect(result).toMatchObject({ usableMs: 0, usableSource: 'poll' })
	})
})

describe('a page over its budget is re-measured once before it fails (Ruben, 22 Dec 2026)', () => {
	const limit = (floorMs) => ({ floorMs, allowanceMs: 150, limitMs: floorMs + 150, firstContentLimitMs: 300, floorFirstContentMs: null, expired: null })
	const reading = (floorMs, totalMs, contentMs) => ({
		limit: limit(floorMs),
		result: { name: 'Workspace', path: '/w', loads: [totalMs], medianMs: totalMs, firstContent: [contentMs], firstContentMs: contentMs, failure: null, slowest: [] },
	})
	const scripted = (...readings) => {
		const calls = []
		const measureOnce = async ({ fresh }) => {
			calls.push(fresh)
			return readings[calls.length - 1]
		}
		return { calls, measureOnce }
	}

	it('measures once when the page is within its limits', async () => {
		const { calls, measureOnce } = scripted(reading(600, 700, 250))
		const verdict = await judgeWithRecheck(measureOnce)
		expect(verdict).toMatchObject({ passed: true, second: null })
		expect(calls).toEqual([false])
	})

	it('passes when the re-measurement, with a fresh floor, is within the limits', async () => {
		const { calls, measureOnce } = scripted(reading(600, 900, 250), reading(800, 900, 250))
		const verdict = await judgeWithRecheck(measureOnce)
		expect(verdict.passed).toBe(true)
		expect(calls).toEqual([false, true])
	})

	it('fails only when both readings are over, and the message names both', async () => {
		const { calls, measureOnce } = scripted(reading(600, 900, 250), reading(620, 880, 420))
		const verdict = await judgeWithRecheck(measureOnce)
		expect(verdict.passed).toBe(false)
		expect(calls).toEqual([false, true])
		const text = formatRecheckFailure(verdict.first, verdict.second)
		expect(text).toContain('Over its budget on both measurements.')
		expect(text).toContain('First: Workspace: floor 600 ms, total 900 ms, total - floor +300 ms (limit +150)')
		expect(text).toContain('Re-measured (floor and page again): Workspace (/w) loaded in 880 ms')
		expect(text).toContain('first useful content at 420 ms')
	})

	it('does not re-measure a page that did not load at all, or when PERF_RECHECK=0 asks for one reading', async () => {
		const broken = { limit: limit(600), result: { ...reading(600, 0, 0).result, medianMs: null, failure: 'never became usable' } }
		const first = scripted(broken)
		expect(await judgeWithRecheck(first.measureOnce)).toMatchObject({ passed: false, second: null })
		expect(first.calls).toEqual([false])
		const off = scripted(reading(600, 900, 250))
		expect(await judgeWithRecheck(off.measureOnce, { recheck: false })).toMatchObject({ passed: false, second: null })
		expect(off.calls).toEqual([false])
		expect(formatRecheckFailure(reading(600, 900, 250), null)).toBe(formatFailure(reading(600, 900, 250).result, limit(600)))
	})

	it('measures a fresh floor without replacing the one shared in the run', async () => {
		let gotos = 0
		let clockNow = 0
		let readyAt = 0
		let cost = 400
		const page = {
			on: () => {},
			off: () => {},
			goto: async () => {
				gotos++
				readyAt = clockNow + cost
			},
			evaluate: async () => ({ ready: clockNow >= readyAt, busy: false }),
			waitForTimeout: async (ms) => { clockNow += ms },
		}
		const env = { PERF_FLOOR_PATH: '/index.php/apps/floor-fresh/' }
		const shared = await measureFloor(page, { env, runs: 3, clock: () => clockNow })
		cost = 700
		const fresh = await measureFloor(page, { env, runs: 3, clock: () => clockNow, fresh: true })
		const again = await measureFloor(page, { env, runs: 3, clock: () => clockNow })
		expect(shared.medianMs).toBe(400)
		expect(fresh.medianMs).toBe(700)
		expect(again).toBe(shared)
		expect(gotos).toBe(10)
	})
})
