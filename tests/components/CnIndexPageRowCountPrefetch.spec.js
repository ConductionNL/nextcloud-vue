/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage starts a row-count column's grouped read when it is created,
 * before any row is there, so it runs beside the list request.
 *
 * @spec openspec/changes/row-count-beside-the-list/specs/index-page/spec.md#requirement-a-row-count-column-is-read-beside-the-list
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: {} })), post: jest.fn(() => Promise.resolve({ data: {} })) },
}))

import { shallowMount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const axios = jest.requireMock('@nextcloud/axios').default

/**
 * The facet requests the page sent for the `page` schema.
 *
 * @return {Array<object>} Their params.
 */
function facetReads() {
	return axios.get.mock.calls
		.filter(([url, opts]) => String(url).includes('/apps/openregister/api/objects/portaliq/page') && opts && opts.params && opts.params['_facets[portal][type]'])
		.map(([, opts]) => opts.params)
}

describe('CnIndexPage row-count prefetch', () => {
	beforeEach(() => {
		axios.get.mockClear()
	})

	it('asks the pages-per-portal facet on creation, with no rows yet', () => {
		shallowMount(CnIndexPage, {
			props: {
				register: 'portaliq',
				columns: ['title', { key: 'pages', aggregate: { schema: 'page', op: 'count', where: { portal: '@self.slug' } } }],
				objects: [],
			},
		})

		expect(facetReads()).toEqual([{ _limit: 1, '_facets[portal][type]': 'terms' }])
	})

	it('asks nothing for a column without a groupable count', () => {
		shallowMount(CnIndexPage, {
			props: {
				register: 'portaliq',
				columns: ['title', { key: 'last', aggregate: { schema: 'page', op: 'max', field: 'updated', where: { portal: '@self.slug' } } }],
				objects: [],
			},
		})

		expect(facetReads()).toEqual([])
	})
})
