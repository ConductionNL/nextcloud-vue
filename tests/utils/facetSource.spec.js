/**
 * SPDX-License-Identifier: EUPL-1.2
 */
import { facetsFromSource, matchedIds, narrowRows, recountFacets } from '../../src/utils/facetSource.js'

const answer = {
	dimensions: [
		{ key: 'year', label: 'Year', values: [{ value: 2025, count: 2, ids: ['a', 'b'] }, { value: 2026, count: 1, ids: ['c'] }] },
		{ key: 'kind', values: [{ value: 'x', ids: ['a', 'c'] }, 'y'] },
	],
}

describe('facetSource', () => {
	it('reads dimensions with counts and matched ids into the sidebar shape', () => {
		const facets = facetsFromSource(answer)

		expect(Object.keys(facets)).toEqual(['year', 'kind'])
		expect(facets.year.label).toBe('Year')
		expect(facets.year.values[0]).toEqual({ value: 2025, count: 2, ids: ['a', 'b'] })
		expect(facets.kind.values[0].count).toBe(2)
		expect(facets.kind.values[1]).toEqual({ value: 'y', count: 0, ids: [] })
	})

	it('reads the keyed shape and ignores an unreadable answer', () => {
		expect(facetsFromSource({ facets: { year: { values: [{ value: 1, count: 3 }] } } }).year.values[0].count).toBe(3)
		expect(facetsFromSource(null)).toEqual({})
		expect(facetsFromSource({ dimensions: [{ key: '', values: [] }, { key: 'k' }] })).toEqual({})
	})

	it('ticked values of one dimension widen and different dimensions narrow', () => {
		const facets = facetsFromSource(answer)

		expect(matchedIds(facets, {})).toBeNull()
		expect([...matchedIds(facets, { year: [2025, 2026] })].sort()).toEqual(['a', 'b', 'c'])
		expect([...matchedIds(facets, { year: [2025], kind: ['x'] })]).toEqual(['a'])
		expect(matchedIds(facets, { unknown: ['z'] })).toBeNull()
	})

	it('shows only the matched rows and recounts the values for them', () => {
		const facets = facetsFromSource(answer)
		const ids = matchedIds(facets, { kind: ['x'] })
		const rows = [{ id: 'a' }, { id: 'b' }, { uuid: 'c' }]

		expect(narrowRows(rows, ids)).toEqual([{ id: 'a' }, { uuid: 'c' }])
		expect(narrowRows(rows, null)).toBe(rows)
		const counted = recountFacets(facets, ids)
		expect(counted.year.values.map((v) => v.count)).toEqual([1, 1])
		expect(recountFacets(facets, null)).toBe(facets)
	})
})
