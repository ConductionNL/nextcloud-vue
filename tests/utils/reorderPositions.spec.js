/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Given an index with reorder: { field: 'position' }, when the user moves a
 * row, the records whose position changed get their new value.
 */
import { positionChanges } from '../../src/utils/reorderPositions.js'

const rows = [
	{ id: 'a', position: 10 },
	{ id: 'b', position: 20 },
	{ id: 'c', position: 30 },
]

describe('positionChanges', () => {
	it('reuses the existing positions when a row moves up', () => {
		expect(positionChanges(rows, ['a', 'c', 'b'], 'position')).toEqual([
			{ id: 'c', row: rows[2], value: 20 },
			{ id: 'b', row: rows[1], value: 30 },
		])
	})

	it('writes nothing when the order is unchanged', () => {
		expect(positionChanges(rows, ['a', 'b', 'c'], 'position')).toEqual([])
	})

	it('numbers the rows from 1 when positions are missing or shared', () => {
		const loose = [{ id: 'a', position: 1 }, { id: 'b', position: 1 }, { id: 'c' }]
		expect(positionChanges(loose, ['c', 'a', 'b'], 'position').map(({ id, value }) => [id, value])).toEqual([
			['c', 1],
			['a', 2],
			['b', 3],
		])
	})

	it('reads the id from rowKey or @self.id', () => {
		const keyed = [{ uuid: 'x', '@self': { id: 'x' }, rank: 1 }, { uuid: 'y', '@self': { id: 'y' }, rank: 2 }]
		expect(positionChanges(keyed, ['y', 'x'], 'rank', 'uuid').map(({ id, value }) => [id, value])).toEqual([['y', 1], ['x', 2]])
		const selfOnly = [{ '@self': { id: 'p' }, rank: 1 }, { '@self': { id: 'q' }, rank: 2 }]
		expect(positionChanges(selfOnly, ['q', 'p'], 'rank', 'uuid').map(({ id }) => id)).toEqual(['q', 'p'])
	})

	it('ignores unknown ids and answers nothing without a field', () => {
		expect(positionChanges(rows, ['zz', 'b', 'a', 'c'], 'position').map(({ id, value }) => [id, value])).toEqual([['b', 10], ['a', 20]])
		expect(positionChanges(rows, ['c', 'b', 'a'], '')).toEqual([])
		expect(positionChanges(null, ['a'], 'position')).toEqual([])
	})
})
