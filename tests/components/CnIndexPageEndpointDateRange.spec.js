/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index filters on a date range: `sourceConfig.searchFields` names
 * the two query parameters, the endpoint is read again when the reader picks a
 * From and a To date, and clearing a date takes its parameter off. The range
 * stays applied when the quick filter changes.
 *
 * @spec openspec/specs/index-page/spec.md
 */

var mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { narrowRangesWithinLens, rangeBounds, searchFieldParams } from '../../src/utils/searchFieldParams.js'

const sourceConfig = {
	url: '/apps/x/api/transactions',
	rowsPath: 'results',
	searchFields: { booked: { from: { param: 'dateFrom' }, to: { param: 'dateTo' } } },
}

/**
 * Mount the page over the endpoint source.
 *
 * @param {object} [config] The source config.
 * @param {Array} [quickFilters] The quick filter tabs.
 * @return {object} The wrapper.
 */
function mountPage(config = sourceConfig, quickFilters = undefined) {
	const $route = { query: {}, params: {}, path: '/transactions' }
	const $router = { replace: jest.fn(() => Promise.resolve()), push: jest.fn() }
	return mount(CnIndexPage, {
		propsData: { title: 'Transactions', entitySource: 'endpoint', sourceConfig: config, quickFilters, columns: [{ key: 'name', label: 'Name' }] },
		global: { mocks: { $route, $router } },
		mocks: { $route, $router },
		stubs: { CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnIndexSidebar: true },
	})
}

const lastParams = () => mockGet.mock.calls.at(-1)[1].params

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockResolvedValue({ data: { results: [] } })
})

describe('an endpoint index with a date range', () => {
	it('reads the list again with the two bounds as query parameters', async () => {
		const wrapper = mountPage()
		await flushPromises()
		wrapper.vm.namedActiveFilters = { booked: { from: '2026-12-01', to: '2026-12-31' } }
		await flushPromises()
		expect(lastParams()).toEqual({ dateFrom: '2026-12-01', dateTo: '2026-12-31' })
	})

	it('takes a parameter off when its date is cleared', async () => {
		const wrapper = mountPage()
		await flushPromises()
		wrapper.vm.namedActiveFilters = { booked: { from: '2026-12-01', to: '2026-12-31' } }
		await flushPromises()
		wrapper.vm.namedActiveFilters = { booked: { from: '2026-12-01', to: '' } }
		await flushPromises()
		expect(lastParams()).toEqual({ dateFrom: '2026-12-01' })
		wrapper.vm.namedActiveFilters = {}
		await flushPromises()
		expect(lastParams()).toEqual({})
	})

	it('keeps the range applied when the quick filter changes', async () => {
		const quickFilters = [{ label: 'Open', filter: { status: 'open' } }, { label: 'Paid', filter: { status: 'paid' } }]
		const config = { ...sourceConfig, searchFields: { ...sourceConfig.searchFields, status: { param: 'status', single: true } } }
		const wrapper = mountPage(config, quickFilters)
		await flushPromises()
		wrapper.vm.namedActiveFilters = { booked: { from: '2026-12-01', to: '2026-12-31' } }
		await flushPromises()
		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()
		expect(lastParams()).toMatchObject({ dateFrom: '2026-12-01', dateTo: '2026-12-31' })
	})
})

describe('range declarations', () => {
	it('reads both spellings, and a declaration naming one bound', () => {
		expect(rangeBounds({ range: ['a', 'b'] })).toEqual(['a', 'b'])
		expect(rangeBounds({ from: { param: 'a' }, to: { param: 'b' } })).toEqual(['a', 'b'])
		expect(rangeBounds({ from: { param: 'a' } })).toEqual(['a', null])
		expect(rangeBounds({ param: 'a' })).toBeNull()
		expect(rangeBounds(null)).toBeNull()
	})

	it('sends only the bound the declaration names', () => {
		const declared = { booked: { from: { param: 'dateFrom' } } }
		expect(searchFieldParams(declared, { booked: { from: '2026-12-01', to: '2026-12-31' } })).toEqual({ dateFrom: '2026-12-01' })
	})

	it('narrows a lens within a range written with named bounds', () => {
		const declared = { booked: { from: { param: 'dateFrom' }, to: { param: 'dateTo' } } }
		expect(narrowRangesWithinLens(
			{ dateFrom: '2026-12-10', dateTo: '2026-12-17' },
			{ dateFrom: '2026-12-01', dateTo: '2026-12-31' },
			declared,
		)).toEqual({ dateFrom: '2026-12-10', dateTo: '2026-12-17' })
	})
})
