/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A URL-backed logs page sends its filters to the URL, pages by cursor and
 * exports what it shows, so an app places OpenRegister's instance-wide audit
 * trail with one manifest entry (openregister audit-log-page 3.1).
 *
 * @spec openspec/changes/audit-log-page/specs/audit-trail-immutable/spec.md#requirement-an-instance-wide-audit-list-with-filters
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
const mockShowSuccess = jest.fn()
const mockShowError = jest.fn()
jest.mock('@nextcloud/dialogs', () => ({
	__esModule: true,
	showSuccess: (...a) => mockShowSuccess(...a),
	showError: (...a) => mockShowError(...a),
}))

const { mount } = require('@vue/test-utils')
const axios = require('@nextcloud/axios').default
const CnLogsPage = require('../../src/components/CnLogsPage/CnLogsPage.vue').default
const { sourceParams } = require('../../src/utils/logFilterControls.js')

const CONTROLS = [
	{ key: 'actor', label: 'Actor', type: 'text' },
	{ key: 'action', label: 'Action', type: 'select', options: [{ label: 'Created', filter: { action: 'create' } }, { label: 'Deleted', filter: { action: 'delete' } }] },
	{ key: 'created', label: 'Period', type: 'dateRange', range: { fromParam: 'from', toParam: 'to' } },
]
const AUDIT = {
	source: '/apps/openregister/api/audit-trails',
	sourceFilters: true,
	cursorPagination: true,
	exportUrl: '/apps/openregister/api/audit-trails/export',
	exportFormats: ['csv', 'json'],
	filterControls: CONTROLS,
	pagination: { limit: 2 },
}
const flush = () => new Promise((resolve) => setTimeout(resolve))
const stubs = { CnDataTable: true, CnPagination: true, CnPageHeader: true, CnDetailGrid: true, NcLoadingIcon: true, NcEmptyContent: true, NcDialog: true, NcSelect: true, NcTextField: true, CnDateRangePicker: true }

function mountPage(props, query = {}) {
	const route = { name: 'audit', query, params: {} }
	const replace = jest.fn(() => Promise.resolve())
	const w = mount(CnLogsPage, {
		propsData: props,
		stubs,
		mocks: { $route: route, $router: { push: jest.fn(), replace } },
	})
	return { w, replace, route }
}

beforeEach(() => {
	axios.get.mockReset()
	mockShowSuccess.mockReset()
	mockShowError.mockReset()
})

describe('sourceParams', () => {
	it('names a date range by its declared parameters and merges the chosen select option', () => {
		expect(sourceParams(CONTROLS, { actor: 'jan', _f_action: '1', 'created[gte]': '2026-12-01', 'created[lte]': '2026-12-05', other: 'x' }))
			.toEqual({ actor: 'jan', action: 'delete', from: '2026-12-01', to: '2026-12-05' })
		expect(sourceParams([{ key: 'created', type: 'dateRange' }], { 'created[gte]': 'a' })).toEqual({ 'created[gte]': 'a' })
		expect(sourceParams(CONTROLS, { actor: '' })).toEqual({})
	})
})

describe('CnLogsPage source query', () => {
	it('fetches the bare URL when nothing is opted in', async () => {
		axios.get.mockResolvedValue({ data: { results: [] } })
		mountPage({ source: '/api/logs', filterControls: CONTROLS }, { actor: 'jan' })
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/api/logs')
	})

	it('sends the filters, the first cursor and the page size to the URL', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 3 }, { id: 2 }], nextCursor: 2 } })
		const { w } = mountPage(AUDIT, { actor: 'jan', 'created[gte]': '2026-12-01' })
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/audit-trails', { params: { actor: 'jan', from: '2026-12-01', cursor: '', limit: 2 } })
		expect(w.vm.rows).toHaveLength(2)
		expect(w.find('[data-testid="cn-logs-page-cursor"]').exists()).toBe(true)
	})

	it('walks forward by nextCursor and back to the cursor before it', async () => {
		axios.get
			.mockResolvedValueOnce({ data: { results: [{ id: 3 }, { id: 2 }], nextCursor: 2 } })
			.mockResolvedValueOnce({ data: { results: [{ id: 1 }], nextCursor: null } })
			.mockResolvedValueOnce({ data: { results: [{ id: 3 }, { id: 2 }], nextCursor: 2 } })
		const { w } = mountPage(AUDIT)
		await flush()
		w.vm.nextPage()
		await flush()
		expect(axios.get).toHaveBeenLastCalledWith(AUDIT.source, { params: { cursor: '2', limit: 2 } })
		expect(w.vm.nextCursor).toBeNull()
		w.vm.nextPage()
		expect(axios.get).toHaveBeenCalledTimes(2)
		w.vm.previousPage()
		await flush()
		expect(axios.get).toHaveBeenLastCalledWith(AUDIT.source, { params: { cursor: '', limit: 2 } })
		expect(w.vm.cursorStack).toEqual([])
	})

	it('starts over from the first page when a filter changes', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 3 }], nextCursor: 2 } })
		const { w, route } = mountPage(AUDIT)
		await flush()
		w.vm.nextPage()
		await flush()
		route.query = { actor: 'piet' }
		w.vm.$forceUpdate()
		// The signature is computed from $route; re-evaluate it the way a navigation would.
		w.vm.$options.watch.sourceSignature.call(w.vm, JSON.stringify(w.vm.sourceFilterParams()), '{}')
		await flush()
		expect(axios.get).toHaveBeenLastCalledWith(AUDIT.source, { params: { actor: 'piet', cursor: '', limit: 2 } })
		expect(w.vm.cursorStack).toEqual([])
	})

	it('draws one export button per format and saves the file the URL returns', async () => {
		axios.get.mockResolvedValueOnce({ data: { results: [], nextCursor: null } })
		const { w } = mountPage(AUDIT, { actor: 'jan' })
		await flush()
		expect(w.findAll('[data-testid^="cn-logs-page-export-"]')).toHaveLength(2)
		const save = jest.spyOn(w.vm, 'saveFile').mockImplementation(() => {})
		axios.get.mockResolvedValueOnce({ status: 200, data: { success: true, data: { content: 'id,hash,previousHash', filename: 'audit.csv', contentType: 'text/csv' } } })
		await w.vm.exportAs('csv')
		expect(axios.get).toHaveBeenLastCalledWith(AUDIT.exportUrl, { params: { actor: 'jan', cursor: '', limit: 2, format: 'csv' } })
		expect(save).toHaveBeenCalledWith('id,hash,previousHash', 'audit.csv', 'text/csv')
	})

	it('says a queued export runs in the background, and an export error by its reason', async () => {
		axios.get.mockResolvedValueOnce({ data: { results: [] } })
		const { w } = mountPage(AUDIT)
		await flush()
		axios.get.mockResolvedValueOnce({ status: 202, data: { queued: true, message: 'More than 10000 entries match.' } })
		await w.vm.exportAs('json')
		expect(mockShowSuccess).toHaveBeenCalledWith('More than 10000 entries match.')
		axios.get.mockRejectedValueOnce({ response: { data: { error: 'Invalid date' } } })
		await w.vm.exportAs('json')
		expect(mockShowError).toHaveBeenCalledWith('Invalid date')
	})

	it('draws no export buttons without an export URL', async () => {
		axios.get.mockResolvedValue({ data: [] })
		const { w } = mountPage({ source: '/api/logs', exportFormats: ['csv'] })
		await flush()
		expect(w.find('[data-testid="cn-logs-page-export"]').exists()).toBe(false)
	})

	it('writes typed text to the address once typing pauses', async () => {
		jest.useFakeTimers()
		axios.get.mockResolvedValue({ data: [] })
		const { w, replace } = mountPage(AUDIT)
		w.vm.setTextControl(CONTROLS[0], ' jan ')
		expect(w.vm.textValue(CONTROLS[0])).toBe(' jan ')
		expect(replace).not.toHaveBeenCalled()
		jest.advanceTimersByTime(300)
		expect(replace).toHaveBeenCalledWith({ query: { actor: 'jan' } })
		jest.useRealTimers()
	})
})
