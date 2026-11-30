/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * menuTreeEdit, the moves of the menu widget's row editor (launchpad
 * menu-widget REQ-MENU-009): reorder, nest, lift, drop, the three-level
 * guard and the announced sentence.
 */

import {
	announce,
	dropAfter,
	flattenRows,
	liftToParent,
	moveAmongSiblings,
	nestUnderPrevious,
	rowLimits,
	subtreeHeight,
} from '@/components/CnMenuWidgetForm/menuTreeEdit.js'

const labels = (list) => list.map((item) => item.label)

/**
 * Three levels: A > A1 > A1a, then B and C.
 *
 * @return {object[]} the tree.
 */
function tree() {
	return [
		{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1', children: [{ id: 'a1a', label: 'A1a', children: [] }] }] },
		{ id: 'b', label: 'B', children: [] },
		{ id: 'c', label: 'C', children: [] },
	]
}

describe('menuTreeEdit', () => {
	it('moves among siblings and refuses the edges, without touching the input', () => {
		const input = tree()
		const down = moveAmongSiblings(input, [1], 1)
		expect(labels(down.items)).toEqual(['A', 'C', 'B'])
		expect(down.path).toEqual([2])
		expect(labels(input)).toEqual(['A', 'B', 'C'])
		expect(moveAmongSiblings(input, [0], -1)).toBeNull()
		expect(moveAmongSiblings(input, [2], 1)).toBeNull()
	})

	it('drag A below B reverses [A, B] (spec scenario)', () => {
		const result = dropAfter([{ label: 'A' }, { label: 'B' }], [0], [1])
		expect(labels(result.items)).toEqual(['B', 'A'])
		expect(result.path).toEqual([1])
	})

	it('Alt+ArrowRight nests B under A and Alt+ArrowLeft lifts it back after A (spec scenario)', () => {
		const start = [{ label: 'A', children: [] }, { label: 'B', children: [] }]
		const nested = nestUnderPrevious(start, [1])
		expect(labels(nested.items)).toEqual(['A'])
		expect(labels(nested.items[0].children)).toEqual(['B'])
		expect(announce(nested.items, nested.path)).toBe('Moved to position 1 of 1 under A')

		const lifted = liftToParent(nested.items, nested.path)
		expect(labels(lifted.items)).toEqual(['A', 'B'])
		expect(lifted.path).toEqual([1])
		expect(announce(lifted.items, lifted.path)).toBe('Moved to position 2 of 2 at the top level')
	})

	it('refuses a fourth level: nesting, dropping as a child and the row limits', () => {
		const items = tree()
		// A1a has two ancestors: Level down and Add item below are off.
		expect(rowLimits(items, [0, 0, 0])).toEqual({ levelDown: false, addBelow: false })
		// B under A1 would put B on level 3, fine; A (height 3) under nothing is refused.
		expect(rowLimits(items, [1])).toEqual({ levelDown: true, addBelow: true })
		expect(nestUnderPrevious(items, [0])).toBeNull()
		// A (three levels high) cannot nest under anything.
		const moved = moveAmongSiblings(items, [0], 1)
		expect(nestUnderPrevious(moved.items, moved.path)).toBeNull()
		// Dropping B as a child of A1a would make a fourth level.
		expect(dropAfter(items, [1], [0, 0, 0], true)).toBeNull()
		// Dropping B as a child of A1 is a third level: allowed.
		const ok = dropAfter(items, [1], [0, 0], true)
		expect(labels(ok.items[0].children[0].children)).toEqual(['B', 'A1a'])
		expect(ok.path).toEqual([0, 0, 0])
	})

	it('refuses a drop onto the item itself or its own subtree', () => {
		expect(dropAfter(tree(), [0], [0])).toBeNull()
		expect(dropAfter(tree(), [0], [0, 0, 0])).toBeNull()
	})

	it('drops a nested item after a top-level row, at that level', () => {
		const result = dropAfter(tree(), [0, 0, 0], [2])
		expect(labels(result.items)).toEqual(['A', 'B', 'C', 'A1a'])
		expect(result.path).toEqual([3])
		expect(result.items[0].children[0].children).toEqual([])
	})

	it('lifting a top-level item is refused', () => {
		expect(liftToParent(tree(), [1])).toBeNull()
	})

	it('flattens the rows in reading order with level and path', () => {
		expect(flattenRows(tree()).map((row) => [row.item.label, row.level, row.path.join('.')])).toEqual([
			['A', 1, '0'],
			['A1', 2, '0.0'],
			['A1a', 3, '0.0.0'],
			['B', 1, '1'],
			['C', 1, '2'],
		])
		expect(subtreeHeight(tree()[0])).toBe(3)
	})
})
