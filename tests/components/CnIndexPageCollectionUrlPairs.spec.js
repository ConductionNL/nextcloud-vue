/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * #1420 (cases 1 and 2): in a `collectionUrl` list a row that does not say
 * its register/schema is never written through the page's pair, an
 * object-valued `@self.schema` is read by its id, and a copy of another
 * pair's row names the copy in that pair's name field.
 */

const rowA = { id: 'a', title: 'Publication', '@self': { id: 'a', register: 19, schema: 24 } }
const rowB = { id: 'b', name: 'Rule', '@self': { id: 'b', register: 19, schema: 202 } }
const rowC = { id: 'c', title: 'Loose', '@self': { id: 'c' } }
const rowD = { id: 'd', name: 'Nested', '@self': { id: 'd', register: { id: 19 }, schema: { id: 202, slug: 'rule' } } }

const { reactive } = require('vue')

// `mock`-prefixed so jest.mock()'s hoisted factory may reference it; reactive so the list sees fetched rows.
const mockStore = reactive({
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	objectTypeRegistry: {},
	registerObjectType: jest.fn((type, schema, register, slugs) => {
		mockStore.objectTypeRegistry[type] = { schema, register, ...slugs }
	}),
	fetchCollection: jest.fn(async (type) => {
		mockStore.collections = { ...mockStore.collections, [type]: [rowA, rowB, rowC, rowD] }
		return [rowA, rowB, rowC, rowD]
	}),
	fetchSchema: jest.fn(async (type) => (type === '19-202'
		? { id: 202, title: 'Rule', properties: { name: { type: 'string' } } }
		: { id: 24, slug: 'publication', title: 'Publication', properties: {} })),
	getSchema: jest.fn((type) => (type === '19-202' ? { id: 202, configuration: { objectNameField: 'name' } } : null)),
	getRegister: jest.fn(() => null),
	fetchRegister: jest.fn(async () => null),
	getError: jest.fn(() => null),
	saveObject: jest.fn(async (type, data) => ({ ...data })),
	deleteObject: jest.fn(async () => true),
	deleteObjects: jest.fn(async (type, ids) => ({ successfulIds: ids, failedIds: [] })),
})

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const stubNames = ['CnDataTable', 'CnCardGrid', 'CnPagination', 'CnActionsBar', 'CnContextMenu', 'CnRowActions', 'CnIndexSidebar', 'CnPageHeader', 'CnMassDeleteDialog', 'CnMassCopyDialog', 'CnMassExportDialog', 'CnMassImportDialog', 'CnDeleteDialog', 'CnCopyDialog', 'CnFormDialog', 'CnAdvancedFormDialog', 'NcLoadingIcon', 'NcEmptyContent', 'CnIcon']
const stubs = {
	...Object.fromEntries(stubNames.map((n) => [n, true])),
	CnFormDialog: { template: '<div />', methods: { setResult() {}, setValidationErrors() {} } },
}

const flush = () => new Promise((resolve) => setTimeout(resolve))

/**
 * Mount the page.
 *
 * @param {object} [props] Extra props.
 * @return {Promise<object>} The wrapper, after the first fetch.
 */
async function mountPage(props = {}) {
	const wrapper = mount(CnIndexPage, {
		propsData: { title: 'Publications', register: '19', schema: '24', collectionUrl: '/x/api/cat', ...props },
		stubs,
		mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
	})
	await flush()
	await flush()
	return wrapper
}

beforeEach(() => {
	jest.clearAllMocks()
	mockStore.collections = {}
	mockStore.objectTypeRegistry = {}
})

describe('CnIndexPage — collectionUrl rows of unknown or foreign pairs (#1420)', () => {
	it('never deletes a row without its own pair through the page\'s pair', async () => {
		const wrapper = await mountPage()
		const results = []
		wrapper.vm.setSingleDeleteResult = (r) => results.push(r)
		await wrapper.vm.selfActions.handleSingleDelete('c')
		expect(mockStore.deleteObject).not.toHaveBeenCalled()
	})

	it('refuses to save a row without its own pair', async () => {
		const wrapper = await mountPage()
		await expect(wrapper.vm.selfActions.handleRowSave(rowC, { ...rowC, title: 'x' })).rejects.toThrow('register and schema')
		expect(mockStore.saveObject).not.toHaveBeenCalled()
	})

	it('reads an object-valued @self pair by its ids', async () => {
		const wrapper = await mountPage()
		expect(wrapper.vm.rowTypeTarget(rowD)).toEqual({ register: '19', schema: '202', type: '19-202' })
	})

	it('names a copy of another pair\'s row in that pair\'s name field', async () => {
		const wrapper = await mountPage()
		await wrapper.vm.selfActions.handleSingleCopy({ id: 'b', newName: 'Rule (copy)' })
		const [type, clone] = mockStore.saveObject.mock.calls[0]
		expect(type).toBe('19-202')
		expect(clone.name).toBe('Rule (copy)')
	})

	it('a mass copy leaves a row without its own pair out as failed', async () => {
		const wrapper = await mountPage()
		await wrapper.vm.selfActions.handleMassCopy({ ids: ['c'], getName: () => 'x' })
		expect(mockStore.saveObject).not.toHaveBeenCalled()
	})
})
