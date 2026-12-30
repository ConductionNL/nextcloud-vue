/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A date-range facet goes out as `<key>[gte]` / `<key>[lte]`, never as the
 * window object (`<key>=[object Object]`, which OpenRegister answers 500), and
 * a facet keeps its sibling values while one of them is ticked.
 */

import { facetFilterParams, mergeFacet } from '../../src/utils/facets.js'

describe('facetFilterParams with a date-range window', () => {
	it('sends both bounds, the end date as the end of that day', () => {
		expect(facetFilterParams('startDate', { from: '2026-09-21', to: '2026-09-25' }))
			.toEqual({ 'startDate[gte]': '2026-09-21', 'startDate[lte]': '2026-09-25T23:59:59' })
	})

	it('sends only the bound that is set', () => {
		expect(facetFilterParams('startDate', { from: '2026-09-21', to: '' })).toEqual({ 'startDate[gte]': '2026-09-21' })
		expect(facetFilterParams('startDate', { to: '2026-09-25T12:00:00Z' })).toEqual({ 'startDate[lte]': '2026-09-25T12:00:00Z' })
	})

	it('sends nothing for an empty window', () => {
		expect(facetFilterParams('startDate', { from: '', to: '' })).toEqual({})
	})
})

describe('mergeFacet', () => {
	const before = { values: [{ value: 'draft', count: 3 }, { value: 'scheduled', count: 5 }, { value: 'closed', count: 2 }] }

	it('keeps every value seen before the selection, with live counts where known', () => {
		expect(mergeFacet(before, { values: [{ value: 'draft', count: 4 }] }).values).toEqual([
			{ value: 'draft', count: 4 },
			{ value: 'scheduled', count: 5 },
			{ value: 'closed', count: 2 },
		])
	})

	it('adds a value only the live facet has, and falls back to live without a snapshot', () => {
		expect(mergeFacet(before, { values: [{ value: 'new', count: 1 }] }).values.map((b) => b.value))
			.toEqual(['draft', 'scheduled', 'closed', 'new'])
		const live = { values: [] }
		expect(mergeFacet(undefined, live)).toBe(live)
	})
})
