/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage: the built-in Change a field / Run a step entries on the
 * selection strip, and "Select all N matching" as a query selection.
 *
 * @spec openspec/specs/index-page/spec.md#requirement-select-all-matching-hands-the-query-to-the-bulk-job
 * @spec openspec/specs/index-page/spec.md#requirement-a-bulk-act-is-previewed-and-committed-as-one-openregister-job
 */
const mockStore = {
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ id: 21, title: 'Publication', properties: { theme: { type: 'string', enum: ['wonen', 'werk'] } } }),
	getSchema: jest.fn(() => ({ id: 21, title: 'Publication', properties: { theme: { type: 'string', enum: ['wonen', 'werk'] } } })),
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))

const axios = require('@nextcloud/axios').default
const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { resetBulkActionCache } = require('../../src/composables/useBulkJob.js')

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnActionsBar: { name: 'CnActionsBar', props: ['bulkActions', 'allMatchingTotal', 'allMatchingSelected', 'selectedIds'], template: '<div class="bar" />' },
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
	CnBulkEditDialog: { name: 'CnBulkEditDialog', props: ['mode', 'fields', 'query', 'total', 'selectedIds'], template: '<div class="bulk-dialog" />' },
	CnMassDeleteDialog: true,
	CnMassCopyDialog: true,
	CnMassExportDialog: true,
	CnMassImportDialog: true,
	CnDeleteDialog: true,
	CnCopyDialog: true,
	CnFormDialog: true,
	CnAdvancedFormDialog: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnIcon: true,
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const PAGE = Array.from({ length: 25 }, (_, i) => ({ id: `p-${i + 1}`, theme: 'werk' }))

/**
 * Mount a self-fetched page of 25 rows out of `total`.
 *
 * @param {object} props More props.
 * @param {number} [total] How many rows match.
 * @return {Promise<object>} The wrapper.
 */
async function mountPage(props, total = 260) {
	mockStore.collections['stackiq-publication'] = PAGE
	mockStore.pagination['stackiq-publication'] = { total, page: 1, pages: Math.ceil(total / 25), limit: 25 }
	const wrapper = mount(CnIndexPage, {
		propsData: { title: 'Publications', register: 'stackiq', schema: 'publication', ...props },
		global: {
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
		},
	})
	await tick()
	await tick()
	return wrapper
}

/**
 * The actions the strip is handed.
 *
 * @param {object} wrapper The page.
 * @return {Array<string>} Their ids.
 */
function stripIds(wrapper) {
	return (wrapper.findComponent({ name: 'CnActionsBar' }).props('bulkActions') || []).map((a) => a.id)
}

beforeEach(() => {
	resetBulkActionCache()
	axios.get.mockReset()
	axios.get.mockResolvedValue({ data: { results: [{ id: 'openregister:set-properties' }, { id: 'openregister:transition' }], ceiling: 1000 } })
})

describe('CnIndexPage built-in bulk edits', () => {
	it('a page that did not ask shows nothing new', async () => {
		const wrapper = await mountPage({})

		expect(stripIds(wrapper)).toEqual([])
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('offers Change a field and Run a step when declared and the instance runs both', async () => {
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] }, bulkTransitions: true })

		expect(stripIds(wrapper)).toEqual(['edit-field', 'run-step'])
	})

	it('hides an action the instance cannot run, even when declared', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'openregister:transition' }] } })
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] }, bulkTransitions: true })

		expect(stripIds(wrapper)).toEqual(['run-step'])
	})

	it('reads the catalogue when the page asks for a bulk edit only after mounting', async () => {
		const wrapper = await mountPage({})
		expect(axios.get).not.toHaveBeenCalled()

		await wrapper.setProps({ bulkEdit: { fields: ['theme'] } })
		await tick()
		await tick()

		expect(stripIds(wrapper)).toEqual(['edit-field'])
	})

	it('drops a host bulkActions entry that uses a reserved id', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = await mountPage({ bulkActions: [{ id: 'edit-field', label: 'Mine' }, { id: 'tag', label: 'Tag' }] })

		expect(stripIds(wrapper)).toEqual(['tag'])
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('"edit-field" is reserved'))
		warn.mockRestore()
	})

	it('opens the dialog in field mode from the strip', async () => {
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] } })
		wrapper.vm.onBulkAction({ id: 'edit-field', selectedIds: ['p-1'] })
		await tick()

		const dialog = wrapper.findComponent({ name: 'CnBulkEditDialog' })
		expect(dialog.props('mode')).toBe('field')
		expect(dialog.props('fields')).toEqual(['theme'])
	})
})

describe('CnIndexPage select all matching', () => {
	it('offers all 260 once the whole page is ticked', async () => {
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] } })
		const bar = () => wrapper.findComponent({ name: 'CnActionsBar' })
		wrapper.vm.onSelect(PAGE.slice(0, 10).map((r) => r.id))
		await tick()
		expect(bar().props('allMatchingTotal')).toBe(0)

		wrapper.vm.onSelect(PAGE.map((r) => r.id))
		await tick()
		expect(bar().props('allMatchingTotal')).toBe(260)
	})

	it('makes no offer when everything fits on the page', async () => {
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] } }, 25)
		wrapper.vm.onSelect(PAGE.map((r) => r.id))
		await tick()

		expect(wrapper.findComponent({ name: 'CnActionsBar' }).props('allMatchingTotal')).toBe(0)
	})

	it('hands the dialog the list query without paging instead of the ids', async () => {
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] }, filter: { status: 'published' } })
		wrapper.vm.list.searchTerm.value = 'park'
		wrapper.vm.onSelect(PAGE.map((r) => r.id))
		await tick()
		wrapper.findComponent({ name: 'CnActionsBar' }).vm.$emit('selectAllMatching')
		await tick()
		wrapper.vm.onBulkAction({ id: 'edit-field', selectedIds: PAGE.map((r) => r.id) })
		await tick()

		const dialog = wrapper.findComponent({ name: 'CnBulkEditDialog' })
		expect(dialog.props('total')).toBe(260)
		expect(dialog.props('query')).toEqual(expect.objectContaining({ _search: 'park', status: 'published' }))
		expect(dialog.props('query')).not.toHaveProperty('_limit')
		expect(dialog.props('query')).not.toHaveProperty('_page')
	})

	it('a host-managed list offers it from its listQuery, and a listQuery change empties it', async () => {
		const rows = PAGE.map((r) => ({ ...r }))
		const wrapper = await mountPage({
			schema: { id: 21, title: 'Publication', properties: { theme: { type: 'string' } } },
			register: '4',
			objects: rows,
			pagination: { total: 260, page: 1, pages: 11, limit: 25 },
			listQuery: { _search: 'park', _limit: 25, _page: 1, theme: 'werk' },
			bulkEdit: { fields: ['theme'] },
		})
		wrapper.vm.onSelect(rows.map((r) => r.id))
		await tick()
		expect(wrapper.findComponent({ name: 'CnActionsBar' }).props('allMatchingTotal')).toBe(260)
		expect(wrapper.vm.allMatchingQuery).toEqual({ _search: 'park', theme: 'werk' })

		wrapper.findComponent({ name: 'CnActionsBar' }).vm.$emit('selectAllMatching')
		await tick()
		await wrapper.setProps({ listQuery: { _search: 'dak', _limit: 25, _page: 1 } })
		await tick()
		expect(wrapper.vm.allMatchingSelected).toBe(false)
	})

	it('a host-managed list without listQuery makes no offer', async () => {
		const rows = PAGE.map((r) => ({ ...r }))
		const wrapper = await mountPage({ schema: { id: 21, properties: {} }, register: '4', objects: rows, pagination: { total: 260, page: 1, pages: 11, limit: 25 }, bulkEdit: { fields: ['theme'] } })
		wrapper.vm.onSelect(rows.map((r) => r.id))
		await tick()

		expect(wrapper.findComponent({ name: 'CnActionsBar' }).props('allMatchingTotal')).toBe(0)
	})

	it('a search change empties a widened selection', async () => {
		const wrapper = await mountPage({ bulkEdit: { fields: ['theme'] } })
		wrapper.vm.onSelect(PAGE.map((r) => r.id))
		await tick()
		wrapper.findComponent({ name: 'CnActionsBar' }).vm.$emit('selectAllMatching')
		await tick()
		expect(wrapper.vm.allMatchingSelected).toBe(true)

		wrapper.vm.list.searchTerm.value = 'dak'
		await tick()

		expect(wrapper.vm.allMatchingSelected).toBe(false)
		expect(wrapper.vm.internalSelectedIds).toEqual([])
	})
})
