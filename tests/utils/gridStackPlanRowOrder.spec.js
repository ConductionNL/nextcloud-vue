/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/dashboard-shown-card-under-grown-cells/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
 */
import { planRowOrder } from '../../src/utils/gridStack.js'

describe('planRowOrder', () => {
	it('keeps an authored gap and closes one a shrunk card left', () => {
		const a = { id: 'a', x: 0, y: 0, w: 12, h: 2, row: 0 }
		const b = { id: 'b', x: 0, y: 9, w: 6, h: 3, row: 5 }
		const { down, up } = planRowOrder([a, b], 12)
		expect(down).toEqual([])
		expect(up).toEqual([{ node: b, y: 5 }])
	})

	it('puts cards side by side under the taller of the cards above them', () => {
		const q = { x: 0, y: 5, w: 6, h: 7, row: 5 }
		const r = { x: 6, y: 5, w: 6, h: 3, row: 5 }
		const f = { x: 0, y: 8, w: 6, h: 2, row: 8 }
		const c = { x: 6, y: 20, w: 6, h: 2, row: 8 }
		const p = { x: 0, y: 14, w: 12, h: 4, row: 10 }
		const { down, up } = planRowOrder([p, c, f, r, q], 12)
		expect(down).toEqual([{ node: f, y: 12 }])
		expect(up).toEqual([{ node: c, y: 8 }])
		expect(p.y).toBe(14)
	})

	it('orders down moves bottom first and up moves top first', () => {
		const top = { x: 0, y: 0, w: 12, h: 4, row: 0 }
		const one = { x: 0, y: 2, w: 12, h: 1, row: 1 }
		const two = { x: 0, y: 3, w: 12, h: 1, row: 2 }
		const { down } = planRowOrder([top, one, two], 12)
		expect(down.map((m) => m.node)).toEqual([two, one])
	})
})
