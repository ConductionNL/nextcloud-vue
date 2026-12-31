/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * THE FLOWS INDEX IN THE BOARD LOOK (board PqFlows).
 *
 * The run figures beside each flow come from ONE summary request, not from a
 * page of runs: a list that derived "runs this week" from the latest 200 runs
 * would undercount any busy flow and still look right. These tests pin that
 * request, the tab narrowing and counts, the page tabs and the runs source.
 */

var mockGet = jest.fn()
var mockPut = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: (...args) => mockGet(...args),
		put: (...args) => mockPut(...args),
	},
}))

const { flushPromises, mount } = require('@vue/test-utils')
const { createPinia, setActivePinia } = require('pinia')
const { flowRunStatuses, flowRunTriggerLabel, flowTriggerCell, indexSources, startOfWeek } = require('../../src/composables/indexSources.js')
const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

const FLOWS = [
	{ id: 'f1', name: 'Confirm receipt', description: 'Mails the ticket number.', trigger: 'object.created', triggerSchema: 'ticket', enabled: true, owner: 'pieter' },
	{ id: 'f2', name: 'Remind the handler', description: '', trigger: 'schedule', cron: '0 7 * * *', enabled: true, owner: 'pieter' },
	{ id: 'f3', name: 'Weekly overview', description: '', trigger: 'manual', enabled: false, owner: 'pieter' },
]

const SUMMARY = {
	f1: { lastRun: { uuid: 'r1', status: 'completed', created: '2026-10-16T08:41:00+00:00' }, runsSince: 31 },
	f2: { lastRun: { uuid: 'r2', status: 'failed', created: '2026-10-15T15:12:00+00:00' }, runsSince: 7 },
	f3: { lastRun: null, runsSince: 0 },
}

/**
 * Answer the flow list, the summary, the run history and the catalogue.
 *
 * @param {string} url The request URL.
 * @return {Promise<object>} The response.
 */
function answer(url) {
	if (url.includes('/api/flow-runs/summary')) {
		return Promise.resolve({ data: { results: SUMMARY } })
	}
	if (url.includes('/api/flow-runs')) {
		return Promise.resolve({ data: { results: [{ uuid: 'r1', flowId: 'f1', status: 'completed', created: '2026-10-16T08:41:00+00:00', trigger: 'object.created' }] } })
	}
	if (url.includes('/api/flow/event-catalog')) {
		return Promise.resolve({ data: { results: [{ id: 'object.created', label: 'Object created' }] } })
	}
	if (url.includes('/api/flows')) {
		return Promise.resolve({ data: { results: FLOWS } })
	}
	return Promise.resolve({ data: { results: [] } })
}

beforeEach(() => {
	setActivePinia(createPinia())
	mockGet.mockReset()
	mockGet.mockImplementation(answer)
	mockPut.mockReset()
})

describe('the flows source reads its run figures from the summary', () => {
	it('asks the summary once, for every listed flow, since Monday', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })

		const calls = mockGet.mock.calls.filter(([url]) => url.includes('/api/flow-runs/summary'))
		expect(calls).toHaveLength(1)
		expect(calls[0][1].params).toEqual({ flowIds: 'f1,f2,f3', since: startOfWeek() })
	})

	it('asks the list to carry the summary since Monday', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })

		const list = mockGet.mock.calls.find(([url]) => url.endsWith('/api/flows'))
		expect(list[1].params).toEqual({ app: 'pipelinq', runSummarySince: startOfWeek() })
	})

	it('🔴 skips the chained summary read when the list carried it', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/api/flows')
			? Promise.resolve({ data: { results: FLOWS, runSummary: SUMMARY, runSummarySince: '2026-10-12T00:00:00+00:00' } })
			: answer(url)))
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })
		await flushPromises()

		expect(mockGet.mock.calls.filter(([url]) => url.includes('/api/flow-runs/summary'))).toHaveLength(0)
		expect(source.rows().map((row) => row.runsThisWeek)).toEqual([31, 7, 0])
		expect(source.store.runSummaryCarriedSince).toBe(startOfWeek())
	})

	it('reads the summary when an older OpenRegister answers the plain list', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })

		expect(source.store.runSummaryCarriedSince).toBe(null)
		expect(mockGet.mock.calls.filter(([url]) => url.includes('/api/flow-runs/summary'))).toHaveLength(1)
	})

	it('the runs page skips the summary read when the list carried it, and asks per flow otherwise', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/api/flows')
			? Promise.resolve({ data: { results: FLOWS, runSummary: SUMMARY } })
			: answer(url)))
		await indexSources.flowRuns().load({ app: 'pipelinq' })
		expect(mockGet.mock.calls.filter(([url]) => url.includes('/api/flow-runs/summary'))).toHaveLength(0)

		mockGet.mockClear()
		await indexSources.flowRuns({ flowId: 'f2' }).load({ app: 'pipelinq', flowId: 'f2' })
		const list = mockGet.mock.calls.find(([url]) => url.endsWith('/api/flows'))
		expect(list[1].params).toEqual({ app: 'pipelinq' })
		expect(mockGet.mock.calls.filter(([url]) => url.includes('/api/flow-runs/summary'))).toHaveLength(1)
	})

	it('reads a last run that reached its End step as succeeded and healthy', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })
		await flushPromises()
		source.store.runSummary = { f1: { lastRun: { status: 'stopped', outcome: 'completed' }, runsSince: 1 } }

		expect(source.rows()[0]).toMatchObject({ lastRunLabel: 'Succeeded', lastRunStatus: 'completed', lastRunFailed: false })
	})

	it('shows the last run, its time, the week count and how each flow starts', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })
		await flushPromises()
		const rows = source.rows()

		expect(rows.map((row) => row.lastRunLabel)).toEqual(['Succeeded', 'Failed', 'Not run yet'])
		expect(rows[0].lastRunAt).not.toBe('')
		expect(rows[2].lastRunAt).toBe('')
		expect(rows.map((row) => row.runsThisWeek)).toEqual([31, 7, 0])
		expect(rows.map((row) => row.statusLabel)).toEqual(['Active', 'Active', 'Paused'])
		expect(rows[0].triggerLabel).toBe('Object created')
		expect(rows[0].triggerDetail).toBe('ticket')
		expect(rows[1].triggerDetail).toBe('0 7 * * *')
	})

	it('a flow refused to run reads Cannot run with the reason, and counts as an error (REQ-FS-011)', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })
		await flushPromises()
		source.store.flows = [{ ...FLOWS[2], enabled: true, status: 'error', statusMessage: 'Step review does not continue anywhere.' }]
		source.store.runSummary = {}

		const row = source.rows()[0]
		expect(row).toMatchObject({ lastRunLabel: 'Cannot run', lastRunAt: 'Step review does not continue anywhere.', lastRunFailed: true })
		const lastRun = source.columns.find((column) => column.key === 'lastRunLabel')
		expect(lastRun.widgetProps.colorMap['Cannot run']).toBe('error')
		await source.load({ app: 'pipelinq', state: 'errors' })
		source.store.flows = [{ ...FLOWS[2], enabled: true, status: 'error', statusMessage: 'x' }]
		expect(source.rows().map((r) => r.id)).toEqual(['f3'])
	})

	it('narrows to the active tab and counts every tab from the loaded list', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq', state: 'errors' })

		expect(source.rows().map((row) => row.id)).toEqual(['f2'])
		expect(source.tabCounts()).toEqual({ 0: 3, 1: 2, 2: 1, 3: 1 })

		await source.load({ app: 'pipelinq', state: 'paused' })
		expect(source.rows().map((row) => row.id)).toEqual(['f3'])
	})

	it('offers the flows and this week\'s runs as page tabs, with their totals', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })

		expect(source.pageTabs()).toEqual([
			{ id: 'flows', label: 'Flows', to: '/flows', count: 3 },
			{ id: 'runs', label: 'Runs this week', to: '/flow-runs', count: 38 },
		])
		expect(source.footerNote).toContain('paused flow')
	})

	it('🔴 draws the columns of board OrFlows without a page asking: the health dot and the owner', () => {
		const columns = indexSources.flows().columns

		expect(columns.map((column) => column.key)).toEqual(['lastRunStatus', 'name', 'triggerLabel', 'lastRunLabel', 'runsThisWeek', 'owner', 'statusLabel'])
		expect(columns[0].labelHidden).toBe(true)
	})

	it('leaves the dot and the owner out when a page says so', () => {
		const keys = indexSources.flows({ extraColumns: [] }).columns.map((column) => column.key)

		expect(keys).toEqual(['name', 'triggerLabel', 'lastRunLabel', 'runsThisWeek', 'statusLabel'])
	})

	it('hands a flow\'s owner and its last run to the row', async () => {
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })
		await flushPromises()
		const [row] = source.rows()

		expect(row.owner).toBe('pieter')
		expect(row.lastRunStatus).toBe('completed')
	})

	it('draws a flow\'s health from its row', () => {
		const cell = (row) => mount(CnCellRenderer, { props: { widget: 'flowHealth', value: row.lastRunStatus, row } }).find('[data-testid="flow-health"]').attributes('data-health')

		expect(cell({ enabled: true, lastRunStatus: 'failed' })).toBe('error')
		expect(cell({ enabled: true, lastRunStatus: 'completed' })).toBe('success')
		expect(cell({ enabled: true, lastRunStatus: '' })).toBe('info')
		expect(cell({ enabled: false, lastRunStatus: 'failed' })).toBe('disabled')
	})

	it('draws no counters and no subject column unless a page asks', async () => {
		const source = indexSources.flowRuns()
		await source.load({ app: 'pipelinq' })

		expect(source.counters()).toEqual([])
		expect(source.columns.map((column) => column.key)).not.toContain('subjectLabel')
	})

	it('counts the runs in the list and names the subject of a row', async () => {
		const store = indexSources.flowRuns().store
		const source = indexSources.flowRuns({ counters: true })
		store.recentRuns = [{ uuid: 'r1', flowId: 'f1', status: 'completed', subjects: { case: { uuid: 'c1' } } }]

		expect(source.columns.map((column) => column.key)).toContain('subjectLabel')
		expect(source.counters().map((tile) => tile.count)).toEqual([1, 1, 0, 0, 1])
		expect(source.rows()[0]).toMatchObject({ subjectLabel: 'c1', subjectRoles: 'case' })
	})

	it('shows duration, trigger kind, run-as user and the error of a failed run', () => {
		const source = indexSources.flowRuns()
		source.store.flows = FLOWS
		source.store.recentRuns = [
			{ uuid: 'r1', flowId: 'f1', status: 'failed', error: 'Mail server refused', created: '2026-10-16T08:41:00+00:00', updated: '2026-10-16T08:41:02+00:00', trigger: 'object.created', runAs: 'pieter' },
			{ uuid: 'r2', flowId: 'f2', status: 'completed', created: '2026-10-16T09:00:00+00:00', updated: '2026-10-16T09:00:00.096+00:00', trigger: 'schedule', runAs: 'anna', error: 'ignored' },
		]

		const rows = source.rows()

		expect(rows[0]).toMatchObject({ durationLabel: '2 s', triggerLabel: 'Object event', triggerDetail: 'object.created', runAsLabel: 'pieter', errorText: 'Mail server refused' })
		expect(rows[1]).toMatchObject({ durationLabel: '96 ms', triggerLabel: 'On a schedule', triggerDetail: '', runAsLabel: 'anna', errorText: '' })
		expect(source.columns.map((column) => column.key)).toEqual(expect.arrayContaining(['durationLabel', 'triggerLabel', 'runAsLabel']))
		expect(source.columns.find((column) => column.key === 'flowName').secondary).toBe('errorText')
	})

	it('names the five ways a run starts', () => {
		const label = (trigger) => flowRunTriggerLabel({ trigger })

		expect([label('schedule'), label('manual'), label(''), label('webhook'), label('sub-flow'), label('object.updated')])
			.toEqual(['On a schedule', 'Run by hand', 'Run by hand', 'Webhook', 'Sub-flow', 'Object event'])
	})

	it('lists only failed and stopped runs on the Failed filter, and counts them', async () => {
		const source = indexSources.flowRuns()
		await source.load({ app: 'pipelinq', state: 'failed' })
		source.store.recentRuns = [
			{ uuid: 'r1', flowId: 'f1', status: 'completed' },
			{ uuid: 'r2', flowId: 'f1', status: 'failed', error: 'boom' },
			{ uuid: 'r3', flowId: 'f2', status: 'stopped', outcome: 'stopped' },
			{ uuid: 'r4', flowId: 'f2', status: 'dead_letter' },
		]

		expect(source.rows().map((row) => row.id)).toEqual(['r2', 'r3', 'r4'])
		expect(source.tabCounts()).toEqual({ 0: 4, 1: 3 })
		expect(source.quickFilters.map((tab) => tab.filter.state)).toEqual(['all', 'failed'])

		await source.load({ app: 'pipelinq', state: 'all' })
		source.store.recentRuns = [{ uuid: 'r1', flowId: 'f1', status: 'completed' }, { uuid: 'r2', flowId: 'f1', status: 'failed' }]
		expect(source.rows()).toHaveLength(2)
	})

	it('narrows the run history to one flow', async () => {
		const source = indexSources.flowRuns({ flowId: 'f2' })
		await source.load({ app: 'pipelinq', flowId: 'f2' })

		const request = mockGet.mock.calls.filter(([url]) => url.endsWith('/api/flow-runs')).pop()

		expect(request[1].params.flowIds).toBe('f2')
	})

	it('switches a flow off by writing the stored flow back whole', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/api/flows/f1')
			? Promise.resolve({ data: { ...FLOWS[0], nodes: [{ id: 'n1' }] } })
			: answer(url)))
		mockPut.mockImplementation((url, body) => Promise.resolve({ data: body }))
		const source = indexSources.flows()
		await source.load({ app: 'pipelinq' })

		const status = source.columns.find((column) => column.key === 'statusLabel')
		await status.widgetProps.onToggle({ id: 'f1' }, false)

		expect(mockPut.mock.calls[0][1]).toMatchObject({ enabled: false, nodes: [{ id: 'n1' }] })
		expect(source.rows().find((row) => row.id === 'f1').statusLabel).toBe('Paused')
	})
})

describe('the flow runs source', () => {
	it('lists this week\'s runs of the app\'s flows and opens one on its canvas', async () => {
		const source = indexSources.flowRuns()
		await source.load({ app: 'pipelinq' })

		const history = mockGet.mock.calls.find(([url]) => url.endsWith('/api/flow-runs'))
		expect(history[1].params).toEqual({ flowIds: 'f1,f2,f3', since: startOfWeek(), limit: 200 })

		const rows = source.rows()
		expect(rows[0]).toMatchObject({ id: 'r1', flowName: 'Confirm receipt', statusLabel: 'Succeeded' })
		expect(source.rowTarget(rows[0])).toEqual({ path: '/flows/f1', query: { run: 'r1' } })
		expect(source.showAdd).toBe(false)
	})
})

describe('helpers', () => {
	it('starts the week on Monday at midnight', () => {
		const start = new Date(startOfWeek(new Date(2026, 9, 18, 15, 0)))
		expect(start.getDay()).toBe(1)
		expect(start.getDate()).toBe(12)
		expect(start.getHours()).toBe(0)
	})

	it('reads a manual flow and an unknown status honestly', () => {
		expect(flowTriggerCell({ trigger: 'manual' }).label).toBe('Run by hand')
		expect(flowTriggerCell({ trigger: 'object.deleted' }, []).label).toBe('object.deleted')
		expect(flowRunStatuses().dead_letter.variant).toBe('error')
	})
})

describe('CnCellRenderer switch and iconLabel widgets', () => {
	it('shows the new state at once and puts it back when the toggle fails', async () => {
		let reject
		const onToggle = jest.fn(() => new Promise((resolve, no) => {
			reject = no
		}))
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		const w = mount(CnCellRenderer, {
			props: { widget: 'switch', value: 'Active', row: { id: 'f1', enabled: true }, widgetProps: { checked: (row) => row.enabled, onToggle } },
		})

		expect(w.vm.switchChecked).toBe(true)
		w.vm.onSwitchToggle(false)
		expect(w.vm.switchChecked).toBe(false)
		expect(onToggle).toHaveBeenCalledWith({ id: 'f1', enabled: true }, false)

		reject(new Error('refused'))
		await flushPromises()
		expect(w.vm.switchChecked).toBe(true)
		expect(w.text()).toContain('Active')
		error.mockRestore()
	})

	it('draws the icon a row asks for beside the label', () => {
		const Icon = { name: 'TestIcon', props: ['size'], template: '<i class="test-icon" />' }
		const w = mount(CnCellRenderer, {
			props: { widget: 'iconLabel', value: 'Object created', row: { icon: Icon }, widgetProps: { icon: (row) => row.icon } },
		})

		expect(w.find('.test-icon').exists()).toBe(true)
		expect(w.find('[data-testid="cn-cell-icon-label"]').text()).toBe('Object created')
	})
})

describe('CnIndexPage reads page tabs, tab counts and the footer note from a named source', () => {
	const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
	const computed = CnIndexPage.computed
	const source = {
		pageTabs: () => [{ id: 'flows', label: 'Flows', to: '/flows', count: 3 }, { id: 'broken', label: '', to: '/x' }],
		tabCounts: () => ({ 0: 3, 1: 2 }),
		footerNote: 'A paused flow keeps its steps.',
	}

	it('draws the source\'s page tabs and drops one without a label', () => {
		expect(computed.sourcePageTabs.call({ isNamedSource: true, namedSource: source })).toEqual([
			{ id: 'flows', label: 'Flows', to: '/flows', count: 3 },
		])
		expect(computed.sourcePageTabs.call({ isNamedSource: false, namedSource: null })).toEqual([])
	})

	it('counts the quick filters from the source unless the manifest declared its own', () => {
		expect(computed.effectiveTabCounts.call({ isNamedSource: true, namedSource: source, quickFilters: null, tabCounts: null })).toEqual({ 0: 3, 1: 2 })
		expect(computed.effectiveTabCounts.call({ isNamedSource: true, namedSource: source, quickFilters: [{ label: 'Mine' }], tabCounts: { 0: 9 } })).toEqual({ 0: 9 })
	})

	it('uses the manifest footer note first, the source\'s otherwise', () => {
		const cnTranslate = (key) => `T(${key})`
		expect(computed.effectiveFooterNote.call({ footerNote: 'Own note', cnTranslate, fillConfigTokens: (text) => text, isNamedSource: true, namedSource: source })).toBe('T(Own note)')
		expect(computed.effectiveFooterNote.call({ footerNote: '', cnTranslate, isNamedSource: true, namedSource: source })).toBe('A paused flow keeps its steps.')
	})

	it('marks the tab of the current route as the current page', () => {
		const isActive = CnIndexPage.methods.isActivePageTab
		expect(isActive.call({ $route: { path: '/flows/' } }, { to: '/flows' })).toBe(true)
		expect(isActive.call({ $route: { path: '/flow-runs' } }, { to: '/flows' })).toBe(false)
	})
})
