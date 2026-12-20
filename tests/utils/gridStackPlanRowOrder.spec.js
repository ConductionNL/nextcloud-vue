/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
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

	it('on a packing grid closes the band a shrunk card left above its layout row', () => {
		// The contact centre dashboard: tiles authored 3 rows high shrink to
		// 134px, and the card authored at row 400 rose only to its row before.
		const banner = { x: 0, y: 0, w: 12, h: 137, row: 0 }
		const tile = { x: 0, y: 160, w: 3, h: 134, row: 160 }
		const tile2 = { x: 3, y: 160, w: 9, h: 134, row: 160 }
		const start = { x: 0, y: 400, w: 12, h: 152, row: 400 }
		const main = { x: 0, y: 560, w: 8, h: 213, row: 560 }
		const side = { x: 8, y: 560, w: 4, h: 112, row: 560 }
		const next = { x: 8, y: 960, w: 4, h: 294, row: 960 }
		const kept = planRowOrder([banner, tile, tile2, start, main, side, next], 12)
		expect(kept.up).toEqual([])
		const { down, up } = planRowOrder([banner, tile, tile2, start, main, side, next], 12, { pack: true })
		expect(down).toEqual([])
		expect(up).toEqual([
			{ node: tile, y: 137 },
			{ node: tile2, y: 137 },
			{ node: start, y: 271 },
			{ node: main, y: 423 },
			{ node: side, y: 423 },
			{ node: next, y: 535 },
		])
	})

	it('keeps the row order on a packing grid', () => {
		const q = { x: 0, y: 0, w: 6, h: 7, row: 0 }
		const r = { x: 6, y: 0, w: 6, h: 3, row: 0 }
		const f = { x: 6, y: 20, w: 6, h: 2, row: 8 }
		const { up } = planRowOrder([f, r, q], 12, { pack: true })
		expect(up).toEqual([{ node: f, y: 3 }])
	})
})
