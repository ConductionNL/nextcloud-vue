/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index over several schemas lists their rows as one, sorted together,
 * each row naming its source type, with a type filter over the sources.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 */
import { filterUnionType, sourceType, UNION_TYPE_KEY, unionRows, unionTypeOptions } from '../../src/utils/unionSources.js'

const SOURCES = [{ schema: 'invoice', label: 'Invoice' }, { schema: 'receipt' }]
const ROWS = [
	[{ id: 'i1', date: '2026-10-02' }, { id: 'i2', date: '2026-09-01' }],
	[{ id: 'r1', date: '2026-10-05' }, { id: 'r2' }],
]

describe('unionSources', () => {
	it('names a source by its label, else its schema', () => {
		expect(sourceType(SOURCES[0])).toBe('Invoice')
		expect(sourceType(SOURCES[1])).toBe('receipt')
	})

	it('lists the rows of both schemas, each with its type, in source order without a sort', () => {
		const rows = unionRows(SOURCES, ROWS)
		expect(rows.map((r) => [r.id, r[UNION_TYPE_KEY]])).toEqual([['i1', 'Invoice'], ['i2', 'Invoice'], ['r1', 'receipt'], ['r2', 'receipt']])
		expect(ROWS[0][0][UNION_TYPE_KEY]).toBeUndefined()
	})

	it('sorts the rows of both schemas together, with absent values last in either order', () => {
		expect(unionRows(SOURCES, ROWS, { sortKey: 'date' }).map((r) => r.id)).toEqual(['i2', 'i1', 'r1', 'r2'])
		expect(unionRows(SOURCES, ROWS, { sortKey: 'date', order: 'desc' }).map((r) => r.id)).toEqual(['r1', 'i1', 'i2', 'r2'])
	})

	it('sorts numbers by size, not as text', () => {
		const rows = unionRows([{ schema: 'a' }, { schema: 'b' }], [[{ id: 'x', n: 10 }], [{ id: 'y', n: 9 }]], { sortKey: 'n' })
		expect(rows.map((r) => r.id)).toEqual(['y', 'x'])
	})

	it('offers one type option per source and filters on it', () => {
		expect(unionTypeOptions(SOURCES, (text) => `t:${text}`)).toEqual([{ value: 'Invoice', label: 't:Invoice' }, { value: 'receipt', label: 't:receipt' }])
		const rows = unionRows(SOURCES, ROWS)
		expect(filterUnionType(rows, 'receipt').map((r) => r.id)).toEqual(['r1', 'r2'])
		expect(filterUnionType(rows, '')).toHaveLength(4)
	})
})
