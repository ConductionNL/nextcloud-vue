/**
 * Tests for CnFilesPage reading its own rows from a declared source, and its
 * declared row actions.
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path, params) => {
		let resolved = `/index.php${path}`
		for (const [k, v] of Object.entries(params || {})) {
			resolved = resolved.replace(`{${k}}`, encodeURIComponent(v))
		}
		return resolved
	}),
}))

jest.mock('@nextcloud/axios', () => {
	const fn = jest.fn()
	fn.get = jest.fn()
	return { __esModule: true, default: fn }
})

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnFilesPage from '@/components/CnFilesPage/CnFilesPage.vue'

const stubs = {
	CnDataTable: {
		template: '<div class="cn-data-table-stub"><div v-for="row in rows" :key="row[rowKey]" class="row"><slot name="row-actions" :row="row" /></div></div>',
		props: ['columns', 'rows', 'rowKey', 'emptyText'],
	},
	CnPageHeader: { template: '<div />', props: ['title', 'description', 'icon', 'visuallyHidden'] },
}

const rows = [
	{ id: 1, fileName: 'a.pdf', status: 'completed' },
	{ id: 2, fileName: 'b.pdf', status: 'failed' },
]

const source = { url: '/apps/openregister/api/v1/files', params: { limit: 20 } }
const retry = { id: 'retry', label: 'Retry', url: '/apps/openregister/api/v1/files/{id}/extract', when: { status: 'failed' } }

function mountWithSource(extra = {}) {
	return mount(CnFilesPage, { props: { folder: '/x', source, ...extra }, global: { stubs } })
}

describe('CnFilesPage with a declared source', () => {
	beforeEach(() => {
		axios.mockReset()
		axios.get.mockReset()
	})

	it('reads the rows from the source url with its params', async () => {
		axios.get.mockResolvedValue({ data: { results: rows, total: 2 } })
		const wrapper = mountWithSource()
		await flushPromises()

		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/openregister/api/v1/files', { params: { limit: 20 } })
		const table = wrapper.findComponent(stubs.CnDataTable)
		expect(table.props('rows')).toEqual(rows)
		expect(table.props('rowKey')).toBe('id')
	})

	it('accepts a plain list as the answer', async () => {
		axios.get.mockResolvedValue({ data: rows })
		const wrapper = mountWithSource()
		await flushPromises()

		expect(wrapper.findComponent(stubs.CnDataTable).props('rows')).toHaveLength(2)
	})

	it('shows the error state when the source cannot be read', async () => {
		axios.get.mockRejectedValue(new Error('boom'))
		const wrapper = mountWithSource()
		await flushPromises()

		expect(wrapper.find('.cn-files-page__error').exists()).toBe(true)
		expect(wrapper.find('.cn-data-table-stub').exists()).toBe(false)
	})

	it('passes declared columns instead of the folder columns', async () => {
		axios.get.mockResolvedValue({ data: rows })
		const columns = [{ key: 'fileName', label: 'File name' }, { key: 'status', label: 'Status' }]
		const wrapper = mountWithSource({ columns })
		await flushPromises()

		expect(wrapper.findComponent(stubs.CnDataTable).props('columns')).toEqual(columns)
	})

	it('offers an action only on rows its when matches', async () => {
		axios.get.mockResolvedValue({ data: rows })
		const wrapper = mountWithSource({ rowActions: [retry] })
		await flushPromises()

		const buttons = wrapper.findAll('[data-testid="cn-files-page-action-retry"]')
		expect(buttons).toHaveLength(1)
		expect(wrapper.findAll('.row')[1].find('[data-testid="cn-files-page-action-retry"]').exists()).toBe(true)
	})

	it('runs the action on the row, then reads the source again', async () => {
		axios.get.mockResolvedValue({ data: rows })
		axios.mockResolvedValue({ data: {} })
		const wrapper = mountWithSource({ rowActions: [retry] })
		await flushPromises()

		await wrapper.vm.runAction(retry, rows[1])
		await flushPromises()

		expect(axios).toHaveBeenCalledWith({ method: 'post', url: '/index.php/apps/openregister/api/v1/files/2/extract' })
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(wrapper.emitted('action-done')[0][0]).toEqual({ action: 'retry', row: rows[1] })
	})

	it('reports a failed action and does not read the source again', async () => {
		axios.get.mockResolvedValue({ data: rows })
		axios.mockRejectedValue(new Error('denied'))
		const wrapper = mountWithSource({ rowActions: [retry] })
		await flushPromises()

		await wrapper.vm.runAction(retry, rows[1])
		await flushPromises()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.emitted('action-failed')[0][0].action).toBe('retry')
	})

	it('keeps the folder listing when no source is given', () => {
		const wrapper = mount(CnFilesPage, { props: { folder: '/x' }, global: { stubs } })

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('.cn-files-page__empty').exists()).toBe(true)
	})
})

describe('CnFilesPage declared filters', () => {
	const filters = [{ key: 'status', label: 'Status', type: 'select', options: [{ value: 'failed', label: 'Failed' }] }]

	beforeEach(() => {
		axios.mockReset()
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: rows })
	})

	it('sends a chosen filter as a query parameter and reads the source again', async () => {
		const wrapper = mountWithSource({ filters })
		await flushPromises()

		await wrapper.vm.onFilterChange({ key: 'status', value: { value: 'failed', label: 'Failed' } })
		await flushPromises()

		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/v1/files', { params: { limit: 20, status: 'failed' } })
	})

	it('sends the search text under the declared parameter once typing pauses', async () => {
		jest.useFakeTimers()
		const wrapper = mountWithSource({ searchParam: 'search' })
		await flushPromises()

		wrapper.vm.onSearch('report')
		expect(axios.get).toHaveBeenCalledTimes(1)
		jest.advanceTimersByTime(300)
		await flushPromises()
		jest.useRealTimers()

		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/v1/files', { params: { limit: 20, search: 'report' } })
	})

	it('clears the filters and the search text', async () => {
		const wrapper = mountWithSource({ filters, searchParam: 'search' })
		await flushPromises()
		await wrapper.vm.onFilterChange({ key: 'status', value: 'failed' })

		await wrapper.vm.clearFilters()
		await flushPromises()

		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/v1/files', { params: { limit: 20 } })
	})

	it('drops a pending search read when the filters are cleared', async () => {
		jest.useFakeTimers()
		const wrapper = mountWithSource({ searchParam: 'search' })
		await flushPromises()

		wrapper.vm.onSearch('report')
		await wrapper.vm.clearFilters()
		await flushPromises()
		const calls = axios.get.mock.calls.length
		jest.advanceTimersByTime(300)
		await flushPromises()
		jest.useRealTimers()

		expect(axios.get).toHaveBeenCalledTimes(calls)
	})

	it('reads the source again when the rendered filter bar emits a change', async () => {
		const FilterBar = { name: 'CnFilterBar', template: '<div class="filter-bar-stub" />', props: ['filters', 'searchValue', 'searchPlaceholder'] }
		const wrapper = mount(CnFilesPage, {
			props: { folder: '/x', source, filters, searchParam: 'search' },
			global: { stubs: { ...stubs, CnFilterBar: FilterBar } },
		})
		await flushPromises()

		wrapper.findComponent(FilterBar).vm.$emit('filter-change', { key: 'status', value: 'failed' })
		await flushPromises()
		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/v1/files', { params: { limit: 20, status: 'failed' } })

		wrapper.findComponent(FilterBar).vm.$emit('clear-all')
		await flushPromises()
		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/v1/files', { params: { limit: 20 } })
	})

	it('does not read the source after the page unmounts during a search pause', async () => {
		jest.useFakeTimers()
		const wrapper = mountWithSource({ searchParam: 'search' })
		await flushPromises()

		wrapper.vm.onSearch('report')
		wrapper.unmount()
		jest.advanceTimersByTime(300)
		jest.useRealTimers()

		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('keeps the newest answer when an older request answers last', async () => {
		let answerFirst
		axios.get
			.mockResolvedValueOnce({ data: rows })
			.mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve }))
			.mockResolvedValueOnce({ data: [rows[1]] })
		const wrapper = mountWithSource({ filters })
		await flushPromises()

		const older = wrapper.vm.onFilterChange({ key: 'status', value: 'completed' })
		await wrapper.vm.onFilterChange({ key: 'status', value: 'failed' })
		answerFirst({ data: [rows[0]] })
		await older
		await flushPromises()

		expect(wrapper.findComponent(stubs.CnDataTable).props('rows')).toEqual([rows[1]])
	})

	it('draws no filter bar without a source', () => {
		const wrapper = mount(CnFilesPage, { props: { folder: '/x', filters }, global: { stubs } })

		expect(wrapper.find('.cn-files-page__filters').exists()).toBe(false)
	})
})

describe('CnFilesPage show-field action', () => {
	it('opens the named field of the row in a dialog without calling a route', async () => {
		axios.mockReset()
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: [{ id: 2, status: 'failed', extractionError: 'Encrypted PDF' }] })
		const viewError = { id: 'view-error', label: 'View error', show: 'extractionError', when: { status: 'failed' } }
		const wrapper = mount(CnFilesPage, {
			props: { folder: '/x', source, rowActions: [viewError] },
			global: { stubs: { ...stubs, NcDialog: { template: '<div class="dialog-stub"><slot /></div>', props: ['name'] } } },
		})
		await flushPromises()

		await wrapper.vm.runAction(viewError, { id: 2, extractionError: 'Encrypted PDF' })

		expect(axios).not.toHaveBeenCalled()
		expect(wrapper.find('.dialog-stub').text()).toBe('Encrypted PDF')
	})
})

describe('CnFilesPage dialog action', () => {
	const share = { id: 'share', label: 'Share by link', dialog: 'FileAccessLinksModal', dialogProp: 'file', whenPresent: ['objectUuid'] }

	function mountShare(cnOpenModal) {
		axios.mockReset()
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { results: [], total: 0 } })
		return mount(CnFilesPage, {
			props: { folder: '/x', source, rowActions: [share] },
			global: { stubs, provide: { cnOpenModal } },
		})
	}

	it('opens the registry modal with the row under the declared prop, without calling a route', async () => {
		const cnOpenModal = jest.fn()
		const wrapper = mountShare(cnOpenModal)
		await flushPromises()
		const row = { id: 3, fileName: 'c.pdf', objectUuid: 'u-1' }

		await wrapper.vm.runAction(share, row)

		expect(axios).not.toHaveBeenCalled()
		expect(cnOpenModal).toHaveBeenCalledWith('FileAccessLinksModal', { file: row })
	})

	it('passes the row as `row` when no prop name is declared', async () => {
		const cnOpenModal = jest.fn()
		const wrapper = mountShare(cnOpenModal)
		await flushPromises()
		const row = { id: 4, objectUuid: 'u-2' }

		await wrapper.vm.runAction({ id: 'x', label: 'X', dialog: 'Other' }, row)

		expect(cnOpenModal).toHaveBeenCalledWith('Other', { row })
	})

	it('shows the action only on rows where the listed fields are filled', async () => {
		const wrapper = mountShare(jest.fn())
		await flushPromises()

		expect(wrapper.vm.actionsFor({ id: 1, objectUuid: 'u-1' })).toEqual([share])
		expect(wrapper.vm.actionsFor({ id: 2, objectUuid: null })).toEqual([])
	})

	it('does nothing when the page runs outside an app shell', async () => {
		const wrapper = mountShare(null)
		await flushPromises()

		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		await wrapper.vm.runAction(share, { id: 3, objectUuid: 'u-1' })

		expect(axios).not.toHaveBeenCalled()
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('FileAccessLinksModal'))
		warn.mockRestore()
	})
})
