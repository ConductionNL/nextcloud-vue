/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page with `facetSource` reads its sidebar facets from a separate endpoint,
 * and the values the user ticks narrow the rows and update the counts.
 *
 * @spec openspec/changes/index-facet-source/specs/index-page/spec.md
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { cnFetchJson } from '../../src/utils/cnFetch.js'

jest.mock('../../src/utils/cnFetch.js', () => ({
	...jest.requireActual('../../src/utils/cnFetch.js'),
	cnFetchJson: jest.fn(),
}))

const ANSWER = {
	dimensions: [
		{ key: 'year', label: 'Year', values: [{ value: 2025, count: 2, ids: ['1', '2'] }, { value: 2026, count: 1, ids: ['3'] }] },
	],
}

async function mountPage(props = {}) {
	const wrapper = mount(CnIndexPage, {
		props: {
			title: 'Catalogue',
			schema: { title: 'Item', properties: { title: { title: 'Title' } } },
			objects: [{ id: '1' }, { id: '2' }, { id: '3' }],
			pagination: { page: 1, pages: 1, total: 3, limit: 20 },
			facetSource: { url: '/apps/x/api/facets', params: { register: 'r' } },
			...props,
		},
		global: {
			provide: { cnLook: 'board', cnTranslate: (key) => key },
			mocks: {
				$router: { push: jest.fn(() => Promise.resolve()), resolve: () => ({ href: '/' }) },
				$route: { query: {}, params: {}, name: 'Items', path: '/items' },
			},
			stubs: { CnActionsBar: true, CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true, CnIcon: true, CnBuildiqEditButton: true, CnSavedViewsControl: true },
		},
	})
	await flushPromises()
	return wrapper
}

describe('CnIndexPage: facetSource', () => {
	beforeEach(() => cnFetchJson.mockReset().mockResolvedValue(ANSWER))

	it('asks the endpoint once and offers its dimensions with counts', async () => {
		const w = await mountPage()

		expect(cnFetchJson).toHaveBeenCalledTimes(1)
		expect(cnFetchJson.mock.calls[0][0]).toBe('/apps/x/api/facets?register=r')
		expect(w.vm.effectiveFacetData.year.values.map((v) => [v.value, v.count])).toEqual([[2025, 2], [2026, 1]])
		expect(w.vm.displayObjects).toHaveLength(3)
	})

	it('shows only the matched rows and updates the counts when a value is ticked', async () => {
		const w = await mountPage({ activeFilters: { year: [2026] } })

		expect(w.vm.displayObjects.map((row) => row.id)).toEqual(['3'])
		expect(w.vm.effectiveFacetData.year.values.map((v) => v.count)).toEqual([0, 1])
	})

	it('keeps every row and an empty sidebar when the endpoint cannot be read', async () => {
		cnFetchJson.mockRejectedValue(new Error('offline'))
		const w = await mountPage({ activeFilters: { year: [2026] } })

		expect(w.vm.effectiveFacetData).toEqual({})
		expect(w.vm.displayObjects).toHaveLength(3)
	})

	it('offers declared filters as sidebar fields the address carries', async () => {
		const w = await mountPage({ facetSource: null, declaredFilters: [{ field: 'year', type: 'year' }, { field: 'amount', type: 'number-range', label: 'Amount' }] })

		expect(w.vm.resolvedSidebar.enabled).toBe(true)
		expect(Object.keys(w.vm.resolvedSidebar.fields)).toEqual(['year', 'amount'])
		expect(w.vm.resolvedSidebar.fields.amount.inputControl).toBe('range')
	})

	it('keeps the sidebar off when the page switched it off', async () => {
		const w = await mountPage({ facetSource: null, sidebar: { enabled: false }, declaredFilters: [{ field: 'year', type: 'year' }] })

		expect(w.vm.resolvedSidebar.enabled).toBe(false)
	})

	it('turns the side panel on for a facet source, also on a page with no sidebar config', async () => {
		const w = await mountPage()

		expect(w.vm.resolvedSidebar.enabled).toBe(true)
	})

	it('keeps the facet dimensions out of the server query', async () => {
		const w = await mountPage()

		expect(w.vm.facetSourceKeys).toEqual(['year'])
	})

	it('reads the endpoint again when its params change', async () => {
		const w = await mountPage()
		await w.setProps({ facetSource: { url: '/apps/x/api/facets', params: { register: 'other' } } })
		await flushPromises()

		expect(cnFetchJson).toHaveBeenCalledTimes(2)
		expect(cnFetchJson.mock.calls[1][0]).toBe('/apps/x/api/facets?register=other')
	})
})
