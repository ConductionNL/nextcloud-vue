/**
 * Tests for useSetupStatus — first-time-setup status composable (ADR-042).
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path) => `/index.php${path}`),
}))

const axios = require('@nextcloud/axios').default
const { useSetupStatus, __resetSetupStatusCacheForTests } = require('../../src/composables/useSetupStatus.js')

const manifest = {
	setup: {
		enabled: true,
		version: 1,
		steps: [
			{ id: 'region', type: 'choice', required: true },
			{ id: 'seed', type: 'run-action', required: false },
		],
	},
}

describe('useSetupStatus', () => {
	beforeEach(() => {
		__resetSetupStatusCacheForTests()
		axios.get.mockReset()
	})

	it('derives requiredUnmet from status + manifest required flags', async () => {
		axios.get.mockResolvedValue({ data: { version: 1, completed: false, steps: { region: { done: false }, seed: { done: true } } } })
		const s = useSetupStatus('procest', manifest)
		await s.refresh()
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual(['region'])
		expect(s.optionalUnmet.value.map((x) => x.id)).toEqual([])
		expect(s.completed.value).toBe(false)
	})

	it('reports completed only when required done AND the server flag is set', async () => {
		axios.get.mockResolvedValue({ data: { version: 1, completed: true, steps: { region: { done: true }, seed: { done: true } } } })
		const s = useSetupStatus('procest', manifest)
		await s.refresh()
		expect(s.requiredUnmet.value.length).toBe(0)
		expect(s.completed.value).toBe(true)
	})

	it('never reports completed while a required step is unmet (stale flag guard)', async () => {
		axios.get.mockResolvedValue({ data: { version: 1, completed: true, steps: { region: { done: false }, seed: { done: true } } } })
		const s = useSetupStatus('procest', manifest)
		await s.refresh()
		expect(s.completed.value).toBe(false)
	})

	it('falls back to nothing-done on fetch error without throwing', async () => {
		axios.get.mockRejectedValue(new Error('boom'))
		const s = useSetupStatus('procest', manifest)
		await s.refresh()
		expect(s.error.value).toBeTruthy()
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual(['region'])
	})

	it('does not count presentational steps as unmet setup work', async () => {
		// `info` / `summary` steps are wizard chrome — they carry no work, so the
		// server never reports a `done` flag for them. Counting them as unmet kept
		// `optionalUnmet` permanently non-empty, which made CnAppRoot's non-gating
		// setup wizard auto-open over the app on every fresh browser profile.
		const chromeManifest = {
			setup: {
				enabled: true,
				version: 1,
				steps: [
					{ id: 'welcome', type: 'info' },
					{ id: 'seed', type: 'run-action', required: true },
					{ id: 'store', type: 'config-fields' },
					{ id: 'done', type: 'summary' },
				],
			},
		}
		// Exactly the shape Buildiq's /api/setup/status returns: only the two
		// actionable steps are reported, and both are done.
		axios.get.mockResolvedValue({ data: { version: 1, completed: true, steps: { seed: { done: true }, store: { done: true } } } })
		const s = useSetupStatus('openbuild', chromeManifest)
		await s.refresh()
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual([])
		expect(s.optionalUnmet.value.map((x) => x.id)).toEqual([])
		expect(s.completed.value).toBe(true)
	})

	it('is disabled (and trivially complete) when the manifest declares no setup', () => {
		const s = useSetupStatus('plainapp', {})
		expect(s.enabled).toBe(false)
		expect(s.completed.value).toBe(true)
		expect(axios.get).not.toHaveBeenCalled()
	})

	// A 403 is the server ANSWERING, not failing: setup endpoints are admin-only.
	// Treating it as "nothing done" put every non-admin in front of a wizard they
	// could not complete, instead of the app. Measured on openbuild, where
	// /api/setup/status returns 200 {completed:true} to an admin and 403 to
	// everyone else.
	it.each([401, 403])('reports completed when the server answers %i — setup is admin-only', async (statusCode) => {
		const err = new Error('forbidden')
		err.response = { status: statusCode }
		axios.get.mockRejectedValue(err)

		const s = useSetupStatus('openbuild', manifest)
		await s.refresh()

		expect(s.forbidden.value).toBe(true)
		expect(s.completed.value).toBe(true)
		// BOTH lists must be empty, and this is the assertion that matters:
		// CnAppRoot gates the blocking wizard on `requiredUnmet.length > 0` and
		// the auto-open on `optionalUnmet.length > 0`. It never reads
		// `completed`, so short-circuiting only `completed` left the wizard
		// showing — verified live before this was added.
		expect(s.requiredUnmet.value).toEqual([])
		expect(s.optionalUnmet.value).toEqual([])
	})

	it('keeps a non-auth error unknown so an admin can still reach the wizard', async () => {
		const err = new Error('server exploded')
		err.response = { status: 500 }
		axios.get.mockRejectedValue(err)

		const s = useSetupStatus('procest', manifest)
		await s.refresh()

		expect(s.forbidden.value).toBe(false)
		expect(s.completed.value).toBe(false)
		// An admin hitting a 500 must still be shown the wizard.
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual(['region'])
	})

	it('clears a previous forbidden verdict once a later fetch succeeds', async () => {
		const err = new Error('forbidden')
		err.response = { status: 403 }
		axios.get.mockRejectedValue(err)

		const s = useSetupStatus('procest', manifest)
		await s.refresh()
		expect(s.completed.value).toBe(true)

		// Same page, caller gains admin (or the grant lands): the real status
		// must win again rather than the stale "not your concern" verdict.
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { version: 1, completed: false, steps: { region: { done: false } } } })
		await s.refresh()

		expect(s.forbidden.value).toBe(false)
		expect(s.completed.value).toBe(false)
		// The unmet lists must come back too, or the wizard would stay hidden
		// from someone who now genuinely needs it.
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual(['region'])
	})
})

/**
 * A step that declares `requires: [appId]` is skipped by CnSetupWizard while
 * any of those apps is not installed and enabled (#1326). Setup status used to
 * ignore `requires`, so such a step stayed "unmet" for ever: an optional one
 * reopened the non-gating wizard over every page, and a required one gated the
 * app behind a wizard that never showed the step. Found by the fleet rollout.
 *
 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-step-whose-required-apps-are-absent-is-not-applicable
 */
describe('useSetupStatus — a step whose required apps are absent is not applicable', () => {
	const { __resetAppStatusCacheForTests } = require('../../src/composables/useAppStatus.js')
	const requiresManifest = {
		setup: {
			enabled: true,
			version: 1,
			steps: [
				{ id: 'currency', type: 'choice', required: true },
				{ id: 'link-invoices', type: 'run-action', requires: ['shillinq'] },
				{ id: 'link-ledger', type: 'run-action', required: true, requires: ['shillinq'] },
				{ id: 'seed', type: 'run-action' },
			],
		},
	}
	const allUndone = {
		version: 1,
		completed: false,
		steps: { currency: { done: true }, 'link-invoices': { done: false }, 'link-ledger': { done: false }, seed: { done: false } },
	}

	/**
	 * Inject the `dependency_statuses` initial state the way Nextcloud does.
	 *
	 * @param {string} appId The app the state belongs to.
	 * @param {object} statuses Statuses keyed by app id.
	 */
	function injectStatuses(appId, statuses) {
		const el = document.createElement('input')
		el.type = 'hidden'
		el.id = `initial-state-${appId}-dependency_statuses`
		el.value = Buffer.from(JSON.stringify(statuses)).toString('base64')
		document.body.appendChild(el)
	}

	beforeEach(() => {
		__resetSetupStatusCacheForTests()
		__resetAppStatusCacheForTests()
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: allUndone })
	})

	afterEach(() => {
		delete global.OC
		document.body.innerHTML = ''
		// @nextcloud/initial-state 3 caches every value it read on the window.
		delete window._nc_initial_state
	})

	it('counts neither an optional nor a required step as unmet while its app is absent', async () => {
		global.OC = { appswebroots: {} }
		const s = useSetupStatus('pipelinq', requiresManifest)
		await s.refresh()
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual([])
		expect(s.optionalUnmet.value.map((x) => x.id)).toEqual(['seed'])
		expect(s.optionalUnmetReported.value.map((x) => x.id)).toEqual(['seed'])
		expect(s.notApplicable.value.map((x) => x.id)).toEqual(['link-invoices', 'link-ledger'])
		const step = s.steps.value.find((x) => x.id === 'link-invoices')
		expect(step.applicable).toBe(false)
		expect(step.missingApps).toEqual(['shillinq'])
	})

	it('POSITIVE CONTROL: counts both steps as unmet once the app is installed and enabled', async () => {
		global.OC = { appswebroots: { shillinq: '/apps/shillinq' } }
		const s = useSetupStatus('pipelinq', requiresManifest)
		await s.refresh()
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual(['link-ledger'])
		expect(s.optionalUnmet.value.map((x) => x.id)).toEqual(['link-invoices', 'seed'])
		expect(s.notApplicable.value).toEqual([])
	})

	it('uses the server-reported dependency_statuses first, as the wizard does', async () => {
		// The browser heuristic would say "present"; the server says installed
		// but disabled. The server wins, exactly as in the wizard's gate.
		global.OC = { appswebroots: { shillinq: '/apps/shillinq' } }
		injectStatuses('pipelinq', { shillinq: { installed: true, enabled: false } })
		const s = useSetupStatus('pipelinq', requiresManifest)
		await s.refresh()
		expect(s.requiredUnmet.value.map((x) => x.id)).toEqual([])
		expect(s.optionalUnmet.value.map((x) => x.id)).toEqual(['seed'])
	})

	it('treats a step as not applicable when only one of several required apps is absent', async () => {
		global.OC = { appswebroots: { shillinq: '/apps/shillinq' } }
		const s = useSetupStatus('pipelinq', {
			setup: { enabled: true, steps: [{ id: 'both', type: 'run-action', requires: ['shillinq', 'filinq'] }] },
		})
		axios.get.mockResolvedValue({ data: { version: 1, completed: true, steps: { both: { done: false } } } })
		await s.refresh()
		expect(s.optionalUnmet.value).toEqual([])
		expect(s.steps.value[0].missingApps).toEqual(['filinq'])
	})
})

/**
 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-page-may-carry-the-setup-status
 */
describe('useSetupStatus: one read, or none when the page carries it', () => {
	/**
	 * Inject the `setup_status` initial state the way Nextcloud does.
	 *
	 * @param {string} appId The app the state belongs to.
	 * @param {object} value The carried value.
	 */
	function injectSetupStatus(appId, value) {
		const el = document.createElement('input')
		el.type = 'hidden'
		el.id = `initial-state-${appId}-setup_status`
		el.value = Buffer.from(JSON.stringify(value)).toString('base64')
		document.body.appendChild(el)
	}

	/**
	 * Let pending promises (the dynamic imports and the GET) settle.
	 *
	 * @return {Promise<void>}
	 */
	const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

	beforeEach(() => {
		__resetSetupStatusCacheForTests()
		axios.get.mockReset()
	})

	afterEach(() => {
		document.body.innerHTML = ''
		// @nextcloud/initial-state 3 caches every value it read on the window.
		delete window._nc_initial_state
	})

	it('asks the endpoint once when a second caller arrives during the first read', async () => {
		let answer
		axios.get.mockReturnValue(new Promise((resolve) => {
			answer = resolve
		}))
		const first = useSetupStatus('procest', manifest)
		const second = useSetupStatus('procest', { ...manifest })
		await flush()
		answer({ data: { version: 1, completed: true, steps: { region: { done: true }, seed: { done: true } } } })
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(first.completed.value).toBe(true)
		expect(second.completed.value).toBe(true)
	})

	it('POSITIVE CONTROL: an explicit refresh still reads again', async () => {
		axios.get.mockResolvedValue({ data: { version: 1, completed: true, steps: {} } })
		const s = useSetupStatus('procest', manifest)
		await flush()
		await s.refresh()
		expect(axios.get).toHaveBeenCalledTimes(2)
	})

	it('takes the carried status and makes no request', async () => {
		injectSetupStatus('procest', { version: 1, completed: true, steps: { region: { done: true }, seed: { done: false } } })
		const s = useSetupStatus('procest', manifest)
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
		expect(s.loading.value).toBe(false)
		expect(s.requiredUnmet.value).toEqual([])
		expect(s.optionalUnmetReported.value.map((x) => x.id)).toEqual(['seed'])
		expect(s.completed.value).toBe(true)
	})

	it('reads a carried { forbidden: true } as the 403 answer, without a request', async () => {
		injectSetupStatus('procest', { forbidden: true })
		const s = useSetupStatus('procest', manifest)
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
		expect(s.forbidden.value).toBe(true)
		expect(s.requiredUnmet.value).toEqual([])
		expect(s.completed.value).toBe(true)
	})
})
