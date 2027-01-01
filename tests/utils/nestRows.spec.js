/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { nestRows } from '../../src/utils/nestRows.js'

const ids = (result) => result.rows.map((row) => row.id)

describe('nestRows', () => {
	const rows = [
		{ id: 'a', parent: null },
		{ id: 'b', parent: 'a' },
		{ id: 'c', parent: null },
		{ id: 'd', parent: 'b' },
		{ id: 'e', parent: 'a' },
	]

	it('puts each child directly under its parent, after the parent\'s earlier children', () => {
		const result = nestRows({ rows, parentField: 'parent' })

		expect(ids(result)).toEqual(['a', 'b', 'd', 'e', 'c'])
		expect(result.depth).toEqual({ a: 0, b: 1, d: 2, e: 1, c: 0 })
		expect(result.childCount).toEqual({ a: 2, b: 1 })
	})

	it('shows a child once, never again at the top', () => {
		const result = nestRows({ rows, parentField: 'parent' })

		expect(new Set(ids(result)).size).toBe(rows.length)
	})

	it('hides the whole subtree of a folded parent but keeps its child count', () => {
		const result = nestRows({ rows, parentField: 'parent', folded: ['a'] })

		expect(ids(result)).toEqual(['a', 'c'])
		expect(result.childCount.a).toBe(2)
	})

	it('folds one level only when only the inner parent is folded', () => {
		expect(ids(nestRows({ rows, parentField: 'parent', folded: ['b'] }))).toEqual(['a', 'b', 'e', 'c'])
	})

	it('treats a row whose parent is not among the rows as a root', () => {
		const filtered = rows.filter((row) => row.id !== 'a')

		const result = nestRows({ rows: filtered, parentField: 'parent' })

		expect(ids(result)).toEqual(['b', 'd', 'c', 'e'])
		expect(result.depth.b).toBe(0)
		expect(result.depth.e).toBe(0)
	})

	it('reads a resolved parent object at its id and a dot-path', () => {
		const resolved = [
			{ id: 'x', links: { up: null } },
			{ id: 'y', links: { up: { id: 'x' } } },
		]

		expect(ids(nestRows({ rows: resolved.reverse(), parentField: 'links.up' }))).toEqual(['x', 'y'])
	})

	it('shows a cycle as roots instead of looping', () => {
		const loop = [
			{ id: 'p', parent: 'q' },
			{ id: 'q', parent: 'p' },
			{ id: 'r', parent: 'r' },
		]

		const result = nestRows({ rows: loop, parentField: 'parent' })

		expect(ids(result).sort()).toEqual(['p', 'q', 'r'])
		expect(Object.values(result.depth)).toEqual([0, 0, 0])
	})

	it('returns the rows untouched without a parent field', () => {
		expect(nestRows({ rows, parentField: '' }).rows).toBe(rows)
		expect(nestRows({ rows: [], parentField: 'parent' }).rows).toEqual([])
	})
})
