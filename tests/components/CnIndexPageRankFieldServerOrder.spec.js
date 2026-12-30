// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * A self-fetching index page with `rankField` asks the server for the rows in
 * rank order while no sort is chosen, so page 2 continues where page 1 stops;
 * a chosen sort is sent instead.
 *
 * @spec openspec/changes/index-rank-field/specs/index-page/spec.md
 */

// `mock`-prefixed so jest.mock()'s hoisted factory may reference it.
const mockStore = require('vue').reactive({
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Task', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Task', properties: {} })),
})

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const flush = () => new Promise((resolve) => setTimeout(resolve))
const fetchCollection = mockStore.fetchCollection

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnBoardView: true,
	CnPagination: true,
	CnActionsBar: true,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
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

/**
 * @param {object} propsData Props.
 * @return {object} The wrapper.
 */
function mountPage(propsData) {
	return mount(CnIndexPage, {
		propsData: { title: 'Backlog', register: 'planninq', schema: 'task', ...propsData },
		stubs,
		mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn(() => Promise.resolve()) } },
	})
}

/**
 * @return {object|undefined} The `_order` of the last fetch.
 */
function lastOrder() {
	const calls = fetchCollection.mock.calls
	return (calls[calls.length - 1][1] || {})._order
}

beforeEach(() => {
	fetchCollection.mockClear()
	mockStore.collections = {}
	mockStore.pagination = {}
})

describe('CnIndexPage rankField order from the server', () => {
	it('asks for the rows in rank order while no sort is chosen', async () => {
		mountPage({ rankField: 'rank' })
		await flush()

		expect(fetchCollection).toHaveBeenCalled()
		expect(lastOrder()).toEqual({ rank: 'asc' })
	})

	it('sends the chosen sort instead', async () => {
		mountPage({ rankField: 'rank', sortKey: 'title', sortOrder: 'desc' })
		await flush()

		expect(lastOrder()).toEqual({ title: 'desc' })
	})

	it('sends no order without a rankField or sort', async () => {
		mountPage({})
		await flush()

		expect(lastOrder()).toBeUndefined()
	})
})
