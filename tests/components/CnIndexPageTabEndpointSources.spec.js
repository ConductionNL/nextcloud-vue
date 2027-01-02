/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page whose tabs each read their own app endpoint (integriq's two
 * dead-letter queues): switching tabs reads that tab's endpoint and shows its
 * columns, a row action refreshes the active tab, and a tab whose endpoint
 * refuses shows its refusal while the other tab stays reachable.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-tab-can-read-its-own-app-endpoint
 */

var mockGet = jest.fn()
var mockPost = jest.fn(() => Promise.resolve({ data: {} }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), post: (...a) => mockPost(...a), request: (config) => mockPost(config.url, config.data) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { tabHasSource, tabSwitchingSource } from '../../src/components/CnIndexPage/useNamedSource.js'

const EVENTS = '/index.php/apps/integriq/api/events/dead-letter'
const SYNC = '/index.php/apps/integriq/api/sync-dead-letter'

const TABS = [
	{
		label: 'Events',
		default: true,
		entitySource: 'endpoint',
		sourceConfig: { url: '/apps/integriq/api/events/dead-letter', rowsPath: 'items', refusedText: 'Only administrators see the event queue.' },
		columns: [{ key: 'event', label: 'Event' }, { key: 'error', label: 'Error' }],
	},
	{
		label: 'Synchronisations',
		entitySource: 'endpoint',
		sourceConfig: { url: '/apps/integriq/api/sync-dead-letter', rowsPath: 'results', refusedText: 'Only administrators see the sync queue.' },
		columns: [{ key: 'source', label: 'Source' }, { key: 'attempts', label: 'Attempts' }],
	},
]

/**
 * Answer each endpoint with its own rows, or refuse one of them.
 *
 * @param {object} [options] Options.
 * @param {string} [options.refuse] The url that answers 403.
 * @return {void}
 */
function answer({ refuse } = {}) {
	mockGet.mockImplementation((url) => {
		if (url === refuse) {
			return Promise.reject(Object.assign(new Error('Request failed with status code 403'), { response: { status: 403, data: {} } }))
		}
		if (url === EVENTS) {
			return Promise.resolve({ data: { items: [{ id: 'e1', event: 'object.created', error: 'timeout' }] } })
		}
		return Promise.resolve({ data: { results: [{ id: 's1', source: 'zgw', attempts: 3 }] } })
	})
}

/**
 * Mount the page over the two tabs.
 *
 * @param {object} [extra] Extra props.
 * @return {object} The wrapper.
 */
function mountPage(extra = {}) {
	const $route = { query: {}, params: {}, path: '/dead-letters' }
	const $router = { replace: jest.fn(() => Promise.resolve()), push: jest.fn() }
	return mount(CnIndexPage, {
		propsData: { title: 'Dead letters', quickFilters: TABS, ...extra },
		mocks: { $route, $router },
		stubs: { CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnIndexSidebar: true },
	})
}

beforeEach(() => mockGet.mockReset())

describe('tabHasSource', () => {
	it('is true only for a tab that names a non-empty entitySource', () => {
		expect(tabHasSource(TABS[0])).toBe(true)
		expect(tabHasSource({ label: 'Open', filter: { status: 'open' } })).toBe(false)
		expect(tabHasSource({ entitySource: '' })).toBe(false)
		expect(tabHasSource(null)).toBe(false)
	})
})

describe('tabSwitchingSource', () => {
	it('answers as the active tab\'s source, else the page\'s, with the tab\'s columns', () => {
		const index = ref(0)
		const page = { rows: () => ['page'], columns: ['p'] }
		const first = { rows: () => ['first'] }
		const tabs = [{ entitySource: 'endpoint', columns: [{ key: 'a' }] }, { label: 'plain' }]
		const source = tabSwitchingSource(tabs, [first, null], page, () => index.value)
		expect(source.rows()).toEqual(['first'])
		expect(source.tabColumns).toEqual([{ key: 'a' }])
		index.value = 1
		expect(source.rows()).toEqual(['page'])
		expect(source.columns).toEqual(['p'])
		expect(source.tabColumns).toBeNull()
	})
})

describe('an index page whose tabs read their own endpoints', () => {
	it('reads the active tab\'s endpoint and shows its columns, and switches both with the tab', async () => {
		answer()
		const wrapper = mountPage()
		await flushPromises()

		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][0]).toBe(EVENTS)
		expect(wrapper.vm.namedRows).toEqual([{ id: 'e1', event: 'object.created', error: 'timeout' }])
		expect(wrapper.vm.declaredColumns.map((column) => column.key)).toEqual(['event', 'error'])

		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()

		expect(mockGet.mock.calls.at(-1)[0]).toBe(SYNC)
		expect(wrapper.vm.namedRows).toEqual([{ id: 's1', source: 'zgw', attempts: 3 }])
		expect(wrapper.vm.declaredColumns.map((column) => column.key)).toEqual(['source', 'attempts'])
	})

	it('reads the active tab again after a row action, and not the other tab', async () => {
		answer()
		const wrapper = mountPage({ actions: [{ id: 'retry', label: 'Retry', type: 'api-call', method: 'POST', url: '/apps/integriq/api/dead-letter/@objectId/retry' }] })
		await flushPromises()
		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()
		mockGet.mockClear()

		const retry = wrapper.vm.mergedActions.find((action) => action.id === 'retry')
		await retry.handler({ id: 's1', source: 'zgw', attempts: 3 })
		await flushPromises()

		expect(mockPost).toHaveBeenCalledTimes(1)
		expect(mockPost.mock.calls[0][0]).toContain('/apps/integriq/api/dead-letter/s1/retry')
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][0]).toBe(SYNC)
	})

	it('shows a refused tab\'s refusedText in place of the rows and keeps the tabs', async () => {
		answer({ refuse: SYNC })
		const wrapper = mountPage()
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-index-page-source-refusal"]').exists()).toBe(false)

		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-index-page-source-refusal"]').text()).toContain('Only administrators see the sync queue.')
		expect(wrapper.vm.tabStripEntries.map((tab) => tab.label)).toEqual(['Events', 'Synchronisations'])

		wrapper.vm.activeQuickFilterIndex = 0
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-index-page-source-refusal"]').exists()).toBe(false)
		expect(wrapper.vm.namedRows).toHaveLength(1)
	})
})

describe('per-tab source options', () => {
	it('pages and searches each tab as its own sourceConfig says', async () => {
		answer()
		const tabs = [
			{ ...TABS[0], sourceConfig: { ...TABS[0].sourceConfig, pages: true, limit: 5 } },
			{ ...TABS[1], sourceConfig: { ...TABS[1].sourceConfig, searchParam: 'q' } },
		]
		const wrapper = mountPage({ quickFilters: tabs })
		await flushPromises()
		expect(mockGet.mock.calls.at(-1)[0]).toBe(EVENTS)
		expect(mockGet.mock.calls.at(-1)[1].params).toMatchObject({ limit: 5, offset: 0 })
		expect(mockGet.mock.calls.at(-1)[1].params).not.toHaveProperty('q')

		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()
		expect(mockGet.mock.calls.at(-1)[0]).toBe(SYNC)
		expect(mockGet.mock.calls.at(-1)[1].params).not.toHaveProperty('limit')

		wrapper.vm.namedSearchTerm = 'zgw'
		await flushPromises()
		expect(mockGet.mock.calls.at(-1)[0]).toBe(SYNC)
		expect(mockGet.mock.calls.at(-1)[1].params).toMatchObject({ q: 'zgw' })
	})
})

describe('tabs that change after mount', () => {
	it('reads the endpoint a new tab names', async () => {
		answer()
		const wrapper = mountPage({ quickFilters: [TABS[0]] })
		await flushPromises()
		expect(mockGet.mock.calls.at(-1)[0]).toBe(EVENTS)

		await wrapper.setProps({ quickFilters: TABS })
		await flushPromises()
		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()

		expect(mockGet.mock.calls.at(-1)[0]).toBe(SYNC)
		expect(wrapper.vm.namedRows).toEqual([{ id: 's1', source: 'zgw', attempts: 3 }])
	})
})
