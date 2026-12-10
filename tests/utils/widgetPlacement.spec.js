/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { addAtChoices, bottomSpot, cellAt, firstFreeSpot, isTaken, outlineLine, pushedBy, shiftedDownBy, topSpot } from '../../src/utils/widgetPlacement.js'

const placements = [
	{ id: 'a', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2 },
	{ id: 'b', gridX: 0, gridY: 2, gridWidth: 6, gridHeight: 2 },
	{ id: 'hidden', gridX: 6, gridY: 2, gridWidth: 6, gridHeight: 2, isVisible: false },
]

describe('widgetPlacement', () => {
	it('finds the first free spot row by row, ignoring hidden widgets', () => {
		expect(firstFreeSpot({ w: 4, h: 3 }, placements, 12)).toEqual({ x: 6, y: 2, w: 4, h: 3 })
		expect(firstFreeSpot({ w: 8, h: 1 }, placements, 12)).toEqual({ x: 0, y: 4, w: 8, h: 1 })
		expect(firstFreeSpot({ w: 20, h: 1 }, [], 12)).toEqual({ x: 0, y: 0, w: 12, h: 1 })
	})

	it('names the top and the bottom spot with the widget it comes after', () => {
		expect(topSpot({ w: 4, h: 3 }, 12)).toEqual({ x: 0, y: 0, w: 4, h: 3 })
		expect(bottomSpot({ w: 4, h: 3 }, placements, 12)).toEqual({ x: 0, y: 4, w: 4, h: 3, afterId: 'b' })
		expect(bottomSpot({ w: 4, h: 3 }, [], 12).afterId).toBeNull()
	})

	it('tells taken cells and makes room', () => {
		expect(isTaken({ x: 0, y: 1, w: 2, h: 1 }, placements)).toBe(true)
		expect(isTaken({ x: 6, y: 2, w: 2, h: 1 }, placements)).toBe(false)
		expect(pushedBy({ x: 0, y: 0, w: 4, h: 1 }, placements)).toEqual([{ id: 'a', gridY: 1 }, { id: 'b', gridY: 3 }])
		expect(shiftedDownBy({ h: 3 }, placements)).toEqual([{ id: 'a', gridY: 3 }, { id: 'b', gridY: 5 }])
	})

	it('reads the cell under the pointer with the grid row height', () => {
		const box = { left: 0, top: 0, width: 1200 }
		expect(cellAt({ clientX: 650, clientY: 170 }, box, 12, { w: 4, h: 2 }, 80)).toEqual({ x: 6, y: 2 })
		expect(cellAt({ clientX: 650, clientY: 170 }, box, 12, { w: 4, h: 2 }, 40)).toEqual({ x: 6, y: 4 })
		expect(cellAt({ clientX: 1190, clientY: 0 }, box, 12, { w: 4, h: 2 })).toEqual({ x: 8, y: 0 })
	})

	it('builds the Add at… menu in order with the spots in the labels', () => {
		const menu = addAtChoices({ title: 'Kop', size: { w: 4, h: 3 }, placements, columns: 12, titleOf: (p) => (p.id === 'b' ? 'Welkom' : '') })
		expect(menu.heading).toBe('Add Kop at')
		expect(menu.choices.map((c) => c.label)).toEqual([
			'First free spot: column 7, row 3',
			'Top, the dashboard shifts down',
			'Bottom, after Welkom',
			'Choose column and row…',
		])
		expect(menu.choices[1].spot.makeRoom).toBe('all')
		expect(addAtChoices({ title: 'Kop', size: { w: 4, h: 3 }, placements: [], columns: 12 }).choices[2].label).toBe('Bottom')
	})

	it('writes the outline line', () => {
		expect(outlineLine({ x: 6, y: 2, w: 4, h: 3 }, false)).toBe('Column 7, row 3 · 4 wide, 3 high · nothing shifts')
		expect(outlineLine({ x: 0, y: 0, w: 4, h: 3 }, true)).toContain('widgets below move down')
	})
})
