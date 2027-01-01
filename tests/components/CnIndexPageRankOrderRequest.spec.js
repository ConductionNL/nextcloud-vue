// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * A ranked self-fetching index page asks OpenRegister to order by the rank
 * field while no sort is chosen, so page 2 continues where page 1 stops; a
 * chosen sort is sent instead.
 *
 * @spec openspec/changes/index-rank-field/specs/index-page/spec.md
 */

// `mock`-prefixed so jest.mock()'s hoisted factory may reference it; reactive
// so rows written after mount reach the footer.
const mockStore = require('vue').reactive({
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Zaak', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Zaak', properties: {} })),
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
		propsData: { title: 'Zaken', register: 'dossiq', schema: 'case', ...propsData },
		stubs,
		mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn(() => Promise.resolve()) } },
	})
}

describe('CnIndexPage — rankField orders on the server', () => {
	beforeEach(() => fetchCollection.mockClear())

	it('sends _order on the rank field, ascending, while no sort is chosen', async () => {
		mountPage({ rankField: 'rank' })
		await flush()
		expect(fetchCollection).toHaveBeenCalled()
		expect(fetchCollection.mock.calls[0][1]._order).toEqual({ rank: 'asc' })
	})

	it('sends the chosen sort instead of the rank order', async () => {
		mountPage({ rankField: 'rank', sortKey: 'title', sortOrder: 'desc' })
		await flush()
		expect(fetchCollection.mock.calls[0][1]._order).toEqual({ title: 'desc' })
	})

	it('sends no _order without a rank field', async () => {
		mountPage({})
		await flush()
		expect(fetchCollection.mock.calls[0][1]._order).toBeUndefined()
	})
})
