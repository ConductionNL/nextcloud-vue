/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { computedColumnText, computedFilterOptions, filterRowsByComputed } from '../../src/utils/computedFilter.js'

const column = { key: 'risk', compute: { kind: 'count', of: 'items' } }
const rows = [
	{ id: 'a', items: [1, 2, 3] },
	{ id: 'b', items: [1] },
	{ id: 'c', items: [4, 5, 6] },
	{ id: 'd' },
]

describe('computedFilter', () => {
	it('reads the computed value as text, empty when there is none', () => {
		expect(computedColumnText(rows[0], column)).toBe('3')
		expect(computedColumnText({ id: 'x', items: 'nope' }, column)).toBe('')
		expect(computedColumnText(rows[0], { key: 'plain' })).toBe('')
		expect(computedColumnText(rows[0], null)).toBe('')
	})

	it('lists the distinct computed values in natural order', () => {
		const many = [{ items: new Array(10).fill(0) }, { items: [1, 2] }, { items: [1, 2] }, { items: [] }]
		expect(computedFilterOptions(many, column).map((o) => o.value)).toEqual(['0', '2', '10'])
	})

	it('keeps every row when nothing is chosen', () => {
		expect(filterRowsByComputed(rows, column, '')).toHaveLength(4)
		expect(filterRowsByComputed(rows, column, [])).toHaveLength(4)
		expect(filterRowsByComputed(rows, column, null)).toHaveLength(4)
	})

	it('keeps the rows whose computed value is chosen', () => {
		expect(filterRowsByComputed(rows, column, '3').map((r) => r.id)).toEqual(['a', 'c'])
		expect(filterRowsByComputed(rows, column, ['1', '3']).map((r) => r.id)).toEqual(['a', 'b', 'c'])
		expect(filterRowsByComputed(rows, column, '9')).toEqual([])
	})

	it('treats a non-array rows argument as empty', () => {
		expect(filterRowsByComputed(undefined, column, '3')).toEqual([])
		expect(computedFilterOptions(undefined, column)).toEqual([])
	})
})
