/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq's supervision plan hides its forecast while it has no row. When its
 * condition came true the forecast was added at its authored row, inside the
 * quarterly overview its content had grown, and GridStack pushed the overview
 * below the forecast. A card brought back, or moved down, now stands under the
 * cards above it as the grid holds them.
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-card-the-layout-brings-back-stands-under-the-cards-above-it
 */
import { mount } from '@vue/test-utils'
import CnDashboardGrid from '../../src/components/CnDashboardGrid/CnDashboardGrid.vue'

const quarters = { id: 'q', gridX: 0, gridY: 5, gridWidth: 6, gridHeight: 3, sizeToContent: true }
const forecast = { id: 'f', gridX: 0, gridY: 8, gridWidth: 6, gridHeight: 2 }
const schedule = { id: 's', gridX: 0, gridY: 8, gridWidth: 12, gridHeight: 4 }

/**
 * Mount the grid and let GridStack hold each item at the given geometry.
 *
 * @param {Array<object>} layout The layout.
 * @param {object} held id -> { x, y, w, h } as GridStack holds it.
 * @return {object} { wrapper, grid, el }
 */
function mountHeld(layout, held) {
	const wrapper = mount(CnDashboardGrid, { propsData: { layout } })
	const grid = wrapper.vm.grid
	const el = (id) => wrapper.find(`[gs-id="${id}"]`).element
	grid.engine.nodes.length = 0
	for (const [id, geometry] of Object.entries(held)) {
		grid.engine.nodes.push({ id, ...geometry, el: el(id) })
	}
	return { wrapper, grid, el }
}

describe('CnDashboardGrid: a card brought back stands under the cards above it', () => {
	it('adds the forecast under a quarterly overview its content grew to 7 rows', async () => {
		const { wrapper, grid, el } = mountHeld([quarters], { q: { x: 0, y: 5, w: 6, h: 7 } })
		await wrapper.setProps({ layout: [quarters, forecast] })
		await wrapper.vm.$nextTick()
		const added = el('f')
		expect(added.getAttribute('gs-y')).toBe('12')
		expect(grid.makeWidget).toHaveBeenCalledWith(added)
		expect(grid.update).not.toHaveBeenCalledWith(el('q'), expect.anything())
	})

	it('keeps the authored row when nothing above is in the way', async () => {
		const { wrapper, el } = mountHeld([quarters], { q: { x: 0, y: 5, w: 6, h: 3 } })
		await wrapper.setProps({ layout: [quarters, forecast] })
		await wrapper.vm.$nextTick()
		expect(el('f').getAttribute('gs-y')).toBe('8')
	})

	it('only reads cards in the columns the card covers', async () => {
		const { wrapper, el } = mountHeld([quarters], { q: { x: 0, y: 5, w: 6, h: 7 } })
		await wrapper.setProps({ layout: [quarters, { ...forecast, gridX: 6 }] })
		await wrapper.vm.$nextTick()
		expect(el('f').getAttribute('gs-y')).toBe('8')
	})

	it('stops a card moved down under the grown cell', async () => {
		const { wrapper, grid, el } = mountHeld([quarters, schedule], {
			q: { x: 0, y: 5, w: 6, h: 7 },
			s: { x: 0, y: 12, w: 12, h: 4 },
		})
		grid.engine.nodes.find((n) => n.id === 's').y = 8
		await wrapper.setProps({ layout: [quarters, { ...schedule, gridY: 10 }] })
		await wrapper.vm.$nextTick()
		expect(grid.update).toHaveBeenCalledWith(el('s'), { x: 0, y: 12, w: 12, h: 4 })
	})

	it('still moves a card down where the layout puts it with nothing in the way', async () => {
		const { wrapper, grid, el } = mountHeld([quarters, schedule], {
			q: { x: 0, y: 5, w: 6, h: 3 },
			s: { x: 0, y: 8, w: 12, h: 4 },
		})
		await wrapper.setProps({ layout: [quarters, { ...schedule, gridY: 10 }] })
		await wrapper.vm.$nextTick()
		expect(grid.update).toHaveBeenCalledWith(el('s'), { x: 0, y: 10, w: 12, h: 4 })
	})
	it('moves a card the compaction lifted down to make room for the cards brought back above it', async () => {
		const { wrapper, grid, el } = mountHeld([quarters, { ...schedule, gridY: 8 }], {
			q: { x: 0, y: 5, w: 6, h: 7 },
			s: { x: 0, y: 12, w: 12, h: 4 },
		})
		await wrapper.setProps({ layout: [quarters, forecast, { ...schedule, gridY: 10 }] })
		await wrapper.vm.$nextTick()
		expect(el('f').getAttribute('gs-y')).toBe('12')
		expect(grid.update).toHaveBeenCalledWith(el('s'), { x: 0, y: 14, w: 12, h: 4 })
	})
})

describe('CnDashboardGrid: the cards keep their row order after a change', () => {
	it('puts a later row back under an earlier one that grew past it', async () => {
		const { wrapper, grid, el } = mountHeld([quarters, forecast, { ...schedule, gridY: 10 }], {
			q: { x: 0, y: 5, w: 6, h: 6 },
			f: { x: 0, y: 15, w: 6, h: 2 },
			s: { x: 0, y: 11, w: 12, h: 4 },
		})
		grid.update.mockClear()
		wrapper.vm.placeInRowOrder()
		expect(grid.update).toHaveBeenCalledWith(el('s'), { y: 13 })
		expect(grid.update).toHaveBeenCalledWith(el('f'), { y: 11 })
		const order = grid.update.mock.calls.map((call) => call[0].getAttribute('gs-id'))
		expect(order).toEqual(['s', 'f'])
		expect(wrapper.emitted('layout-change')).toBeUndefined()
	})

	it('moves nothing when the cards stand in their order', async () => {
		const { wrapper, grid } = mountHeld([quarters, forecast], {
			q: { x: 0, y: 5, w: 6, h: 6 },
			f: { x: 0, y: 11, w: 6, h: 2 },
		})
		grid.update.mockClear()
		wrapper.vm.placeInRowOrder()
		expect(grid.update).not.toHaveBeenCalled()
	})

	it('leaves a page with clear rows and edit mode to their own placing', async () => {
		const { wrapper, grid } = mountHeld([quarters, { ...forecast, clear: true }], {
			q: { x: 0, y: 5, w: 6, h: 6 },
			f: { x: 0, y: 20, w: 6, h: 2 },
		})
		grid.update.mockClear()
		wrapper.vm.placeInRowOrder()
		await wrapper.setProps({ layout: [quarters, forecast], editable: true })
		grid.update.mockClear()
		wrapper.vm.placeInRowOrder()
		expect(grid.update).not.toHaveBeenCalled()
	})
})

describe('CnDashboardGrid: the row order is written in one engine batch', () => {
	it('sets the planned rows on the nodes without moving cards one by one', async () => {
		const { wrapper, grid } = mountHeld([quarters, forecast, { ...schedule, gridY: 10 }], {
			q: { x: 0, y: 5, w: 6, h: 6 },
			f: { x: 0, y: 15, w: 6, h: 2 },
			s: { x: 0, y: 11, w: 12, h: 4 },
		})
		grid.engine.batchUpdate = jest.fn()
		grid.update.mockClear()
		wrapper.vm.placeInRowOrder()
		const node = (id) => grid.engine.nodes.find((n) => n.id === id)
		expect(node('f').y).toBe(11)
		expect(node('s').y).toBe(13)
		expect(node('q').y).toBe(5)
		expect(grid.engine.batchUpdate).toHaveBeenNthCalledWith(1, true)
		expect(grid.engine.batchUpdate).toHaveBeenNthCalledWith(2, false, false)
		expect(grid.update).not.toHaveBeenCalled()
	})
})

describe('CnDashboardGrid: a view-mode grid reports no change', () => {
	it('does not report GridStack packing as the layout out of edit mode', () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: [quarters, forecast] } })
		wrapper.vm.handleGridChange([{ id: 'f', x: 0, y: 14, w: 6, h: 2 }])
		expect(wrapper.emitted('layout-change')).toBeUndefined()
	})

	it('still reports a move made in edit mode', () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: [quarters, forecast], editable: true } })
		wrapper.vm.handleGridChange([{ id: 'f', x: 0, y: 14, w: 6, h: 2 }])
		expect(wrapper.emitted('layout-change')).toHaveLength(1)
	})
})

describe('CnDashboardGrid: GridStack\'s resize pass keeps the row order', () => {
	// @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
	it('puts the cards GridStack packed on a resize back in their row order', () => {
		const { wrapper, grid, el } = mountHeld([quarters, forecast, { ...schedule, gridY: 10 }], {
			q: { x: 0, y: 5, w: 6, h: 3 },
			f: { x: 0, y: 8, w: 6, h: 2 },
			s: { x: 0, y: 10, w: 12, h: 4 },
		})
		// GridStack's onResize commits a batch that packs a float:false grid.
		const packed = jest.fn(() => {
			grid.engine.nodes.find((n) => n.id === 's').y = 8
			grid.engine.nodes.find((n) => n.id === 'f').y = 12
		})
		grid.onResize = packed
		wrapper.vm.keepOrderOnResize()
		grid.update.mockClear()
		grid.onResize(1200, 800)
		expect(packed).toHaveBeenCalledWith(1200, 800)
		expect(grid.update).toHaveBeenCalledWith(el('f'), { y: 8 })
		expect(grid.update).toHaveBeenCalledWith(el('s'), { y: 10 })
		expect(wrapper.emitted('layout-change')).toBeUndefined()
	})

	// @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
	it('moves nothing after a resize that left the cards in order', () => {
		const { wrapper, grid } = mountHeld([quarters, forecast], {
			q: { x: 0, y: 5, w: 6, h: 3 },
			f: { x: 0, y: 8, w: 6, h: 2 },
		})
		grid.onResize = jest.fn()
		wrapper.vm.keepOrderOnResize()
		grid.update.mockClear()
		grid.onResize()
		expect(grid.update).not.toHaveBeenCalled()
	})
})
