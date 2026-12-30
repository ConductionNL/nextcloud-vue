/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * prefetchRowCounts: a row-count column is asked beside the list (one facet
 * request that needs no rows), so the page does not wait list -> counts.
 *
 * @spec openspec/changes/row-count-beside-the-list/specs/index-page/spec.md#requirement-a-row-count-column-is-read-beside-the-list
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))

const axios = jest.requireMock('@nextcloud/axios').default
const { fetchRowAggregates, prefetchRowCounts } = require('../../src/utils/rowAggregate.js')

const pages = { register: 'portaliq', schema: 'page', op: 'count', where: { portal: '@self.slug' } }
const rows = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }]

/**
 * A facet answer.
 *
 * @param {Array<[string, number]>} buckets Value and count per bucket.
 * @param {object} [extra] Overrides of total / total_count / missing.
 * @return {object} The response.
 */
function facetAnswer(buckets, extra = {}) {
	const sum = buckets.reduce((n, [, c]) => n + c, 0)
	return {
		data: {
			results: [],
			total: extra.total ?? sum,
			facets: {
				portal: {
					data: {
						type: 'terms',
						total_count: extra.totalCount ?? buckets.length,
						buckets: buckets.map(([value, count]) => ({ value, count, label: value })),
						missing: { count: 0 },
					},
				},
			},
		},
	}
}

beforeEach(() => {
	axios.get.mockReset()
	axios.post.mockReset()
})

describe('prefetchRowCounts', () => {
	it('asks one facet request without rows, and the rows read their bucket with no further request', async () => {
		axios.get.mockResolvedValue(facetAnswer([['a', 3], ['c', 7]]))

		expect(prefetchRowCounts(pages)).toBe(true)
		expect(axios.get).toHaveBeenCalledTimes(1)
		const [url, { params }] = axios.get.mock.calls[0]
		expect(url).toBe('/index.php/apps/openregister/api/objects/portaliq/page')
		expect(params).toEqual({ _limit: 1, '_facets[portal][type]': 'terms' })

		const out = await fetchRowAggregates(pages, rows)

		expect(out).toEqual([{ value: 3 }, { value: 0 }, { value: 7 }])
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.post).not.toHaveBeenCalled()
	})

	it('is taken once: the next load counts as before', async () => {
		axios.get.mockResolvedValue(facetAnswer([['a', 1], ['b', 1], ['c', 1]]))
		prefetchRowCounts(pages)
		await fetchRowAggregates(pages, rows)
		axios.post.mockResolvedValue({ data: { results: [{ count: 2 }, { count: 4 }, { count: 6 }] } })

		const out = await fetchRowAggregates(pages, rows)

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(out).toEqual([{ value: 2 }, { value: 4 }, { value: 6 }])
	})

	it('does not trust an answer that leaves buckets out', async () => {
		axios.get.mockResolvedValue(facetAnswer([['a', 3]], { totalCount: 2 }))
		axios.post.mockResolvedValue({ data: { results: [{ count: 3 }, { count: 5 }, { count: 0 }] } })
		prefetchRowCounts(pages)

		const out = await fetchRowAggregates(pages, rows)

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(out).toEqual([{ value: 3 }, { value: 5 }, { value: 0 }])
	})

	it('does not trust buckets that do not add up to the total', async () => {
		axios.get.mockResolvedValue(facetAnswer([['a', 3], ['b', 1]], { total: 9 }))
		axios.post.mockResolvedValue({ data: { results: [{ count: 3 }, { count: 1 }, { count: 5 }] } })
		prefetchRowCounts(pages)

		const out = await fetchRowAggregates(pages, rows)

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(out).toEqual([{ value: 3 }, { value: 1 }, { value: 5 }])
	})

	it('falls back when the facet request fails', async () => {
		axios.get.mockRejectedValue(new Error('500'))
		axios.post.mockResolvedValue({ data: { results: [{ count: 1 }, { count: 2 }, { count: 3 }] } })
		prefetchRowCounts(pages)

		const out = await fetchRowAggregates(pages, rows)

		expect(out).toEqual([{ value: 1 }, { value: 2 }, { value: 3 }])
	})

	it('keeps the other where filters on the facet request', () => {
		axios.get.mockResolvedValue(facetAnswer([]))
		prefetchRowCounts({ ...pages, where: { portal: '@self.slug', status: 'published' } })

		expect(axios.get.mock.calls[0][1].params).toEqual({ status: 'published', _limit: 1, '_facets[portal][type]': 'terms' })
	})

	it('starts nothing for an aggregate that cannot be grouped', () => {
		expect(prefetchRowCounts({ ...pages, where: { portal: '@self.slug', owner: '@me' } })).toBe(false)
		expect(prefetchRowCounts({ ...pages, where: { portal: '@self.slug', site: '@self.site' } })).toBe(false)
		expect(prefetchRowCounts({ ...pages, op: 'max', field: 'updated' })).toBe(false)
		expect(axios.get).not.toHaveBeenCalled()
	})
})
