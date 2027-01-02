/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A MIXED index page: it names its own register and schema, and one of its
 * tabs reads an app endpoint. A plain tab lists the register's objects, the
 * endpoint tab lists the endpoint's rows, and neither fetch runs while the
 * other tab is active.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-tab-can-read-its-own-app-endpoint
 */

const { reactive } = require('vue')

const mockObject = { id: 'o1', title: 'Register object', '@self': { id: 'o1', register: 'reg', schema: 'sch' } }

// `mock`-prefixed so jest.mock()'s hoisted factories may reference them.
var mockGet = jest.fn()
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
		mockStore.collections = { ...mockStore.collections, [type]: [mockObject] }
		return [mockObject]
	}),
	fetchSchema: jest.fn(async () => ({ id: 1, title: 'Thing', properties: { title: { type: 'string' } } })),
	getSchema: jest.fn(() => null),
	getRegister: jest.fn(() => null),
	fetchRegister: jest.fn(async () => null),
	getError: jest.fn(() => null),
})

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), post: jest.fn(() => Promise.resolve({ data: {} })) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const QUEUE = '/index.php/apps/integriq/api/events/dead-letter'
const ENDPOINT_ROW = { id: 'e1', event: 'object.created' }

const stubNames = ['CnDataTable', 'CnCardGrid', 'CnPagination', 'CnActionsBar', 'CnContextMenu', 'CnRowActions', 'CnIndexSidebar', 'CnPageHeader', 'NcLoadingIcon', 'NcEmptyContent', 'CnIcon']
const stubs = Object.fromEntries(stubNames.map((n) => [n, true]))

const flush = () => new Promise((resolve) => setTimeout(resolve))

/**
 * The tabs: a plain one, default or not, and one that reads the queue endpoint.
 *
 * @param {boolean} endpointFirst Whether the endpoint tab is the default.
 * @return {Array<object>} The tabs.
 */
function tabs(endpointFirst) {
	return [
		{ label: 'All', default: !endpointFirst },
		{
			label: 'Dead letters',
			default: endpointFirst,
			entitySource: 'endpoint',
			sourceConfig: { url: '/apps/integriq/api/events/dead-letter', rowsPath: 'items' },
			columns: [{ key: 'event', label: 'Event' }],
		},
	]
}

/**
 * Mount the page over register `reg`, schema `sch` and the two tabs.
 *
 * @param {boolean} [endpointFirst] Whether the endpoint tab is the default.
 * @return {Promise<object>} The wrapper, after the first load.
 */
async function mountPage(endpointFirst = false) {
	const wrapper = mount(CnIndexPage, {
		propsData: { title: 'Events', register: 'reg', schema: 'sch', quickFilters: tabs(endpointFirst) },
		stubs,
		mocks: { $route: { params: {}, query: {}, path: '/events' }, $router: { push: jest.fn(), replace: jest.fn(() => Promise.resolve()) } },
	})
	await flush()
	await flush()
	return wrapper
}

beforeEach(() => {
	jest.clearAllMocks()
	mockStore.collections = {}
	mockStore.objectTypeRegistry = {}
	mockGet.mockReset()
	mockGet.mockImplementation(() => Promise.resolve({ data: { items: [ENDPOINT_ROW] } }))
})

describe('an index page that mixes its register with an endpoint tab', () => {
	it('lists the register\'s objects on a plain tab and reads no endpoint', async () => {
		const wrapper = await mountPage(false)

		expect(wrapper.vm.isNamedSource).toBe(false)
		expect(wrapper.vm.isSelfFetchMode).toBe(true)
		expect(mockStore.fetchCollection).toHaveBeenCalled()
		expect(mockGet).not.toHaveBeenCalled()
	})

	it('reads the endpoint on the endpoint tab and fetches no objects beside it', async () => {
		const wrapper = await mountPage(false)
		mockStore.fetchCollection.mockClear()

		wrapper.vm.activeQuickFilterIndex = 1
		await flush()
		await flush()

		expect(wrapper.vm.isNamedSource).toBe(true)
		expect(wrapper.vm.isSelfFetchMode).toBe(false)
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][0]).toBe(QUEUE)
		expect(wrapper.vm.namedRows).toEqual([ENDPOINT_ROW])
		expect(mockStore.fetchCollection).not.toHaveBeenCalled()
	})

	it('goes back to the register\'s objects when a plain tab is chosen again', async () => {
		const wrapper = await mountPage(true)
		expect(mockStore.fetchCollection).not.toHaveBeenCalled()
		expect(mockGet).toHaveBeenCalledTimes(1)
		mockGet.mockClear()

		wrapper.vm.activeQuickFilterIndex = 0
		await flush()
		await flush()

		expect(wrapper.vm.isNamedSource).toBe(false)
		expect(mockStore.fetchCollection).toHaveBeenCalled()
		expect(mockGet).not.toHaveBeenCalled()
	})
})
