// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * CnIndexPage in register/schema mode reads its rows again when a dialog
 * fires `cn:page:refresh` on the event bus, and stops listening once it is
 * unmounted.
 */

const { emit } = require('@nextcloud/event-bus')
const { reactive } = require('vue')

const TYPE = 'timetable-conflict'
const mockStore = reactive({
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	errors: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn(async () => {
		mockStore.collections = { ...mockStore.collections, [TYPE]: [{ id: '1', title: 'Clash' }] }
		mockStore.pagination = { ...mockStore.pagination, [TYPE]: { total: 1, page: 1, pages: 1, limit: 20 } }
		return [{ id: '1', title: 'Clash' }]
	}),
	fetchSchema: jest.fn(),
	getSchema: jest.fn(() => ({ title: 'Conflict', properties: {} })),
})

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnActionsBar: true,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
	CnFormDialog: true,
	CnAdvancedFormDialog: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnIcon: true,
}

/**
 * @return {Promise<void>} Resolves once pending promises and re-renders settle.
 */
function flush() {
	return new Promise((resolve) => setTimeout(resolve))
}

/**
 * @return {object} The mounted wrapper.
 */
function mountPage() {
	return mount(CnIndexPage, {
		propsData: { title: 'Conflicts', register: 'learniq', schema: 'timetable-conflict' },
		stubs,
		mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
	})
}

beforeEach(() => {
	mockStore.collections = {}
	mockStore.pagination = {}
	mockStore.errors = {}
	mockStore.fetchCollection.mockClear()
})

describe('CnIndexPage — cn:page:refresh in register/schema mode', () => {
	it('reads the rows again when the channel fires', async () => {
		const wrapper = mountPage()
		await flush()
		const before = mockStore.fetchCollection.mock.calls.length

		emit('cn:page:refresh', { source: 'dialog' })
		await flush()

		expect(mockStore.fetchCollection.mock.calls.length).toBe(before + 1)
		wrapper.unmount()
	})

	it('keeps the page the reader is on', async () => {
		const wrapper = mountPage()
		await flush()
		wrapper.vm.list.currentPage = 3
		const refresh = jest.spyOn(wrapper.vm.list, 'refresh')

		emit('cn:page:refresh')
		await flush()

		expect(refresh).toHaveBeenCalledWith(3)
		wrapper.unmount()
	})

	it('loads nothing after the page is unmounted', async () => {
		const wrapper = mountPage()
		await flush()
		wrapper.unmount()
		const before = mockStore.fetchCollection.mock.calls.length

		emit('cn:page:refresh')
		await flush()

		expect(mockStore.fetchCollection.mock.calls.length).toBe(before)
	})

	it('leaves a named-source page to its own reload', async () => {
		const wrapper = mountPage()
		await flush()
		const refresh = jest.spyOn(wrapper.vm.list, 'refresh')
		await wrapper.setData({})
		Object.defineProperty(wrapper.vm, 'isNamedSource', { get: () => true, configurable: true })

		wrapper.vm.onPageRefreshChannel()

		expect(refresh).not.toHaveBeenCalled()
		wrapper.unmount()
	})
})
