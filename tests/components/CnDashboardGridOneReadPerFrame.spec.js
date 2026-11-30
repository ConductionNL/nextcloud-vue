/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A content-observer frame measures its cells in the same layout the row
 * matching reads (before the stretch is written), so the frame forces one
 * style recalculation instead of two; a stretched card counts at the height
 * its stretch gives it.
 *
 * @spec openspec/changes/dashboard-row-same-height/specs/dashboard-grid/spec.md
 */
import { mount } from '@vue/test-utils'
import { toRaw } from 'vue'
import CnDashboardGrid from '../../src/components/CnDashboardGrid/CnDashboardGrid.vue'

const LAYOUT = [
	{ id: 'a', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 2, sizeToContent: true },
	{ id: 'b', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 2, sizeToContent: true },
]

describe('CnDashboardGrid: one read pass per content-observer frame', () => {
	it('reads the cells inside the row matching, before the stretch is written', async () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: LAYOUT } })
		const grid = toRaw(wrapper.vm.grid)
		const el = (id) => wrapper.find(`[gs-id="${id}"]`).element
		grid.el = el('a').parentElement
		grid.engine.nodes = LAYOUT.map((l) => ({ id: l.id, x: l.gridX, y: l.gridY, w: l.gridWidth, h: l.gridHeight, el: el(l.id) }))
		for (const node of grid.engine.nodes) {
			node.el.gridstackNode = node
		}
		grid.moveNode = jest.fn()
		grid.update = jest.fn()
		const log = []
		jest.spyOn(wrapper.vm, 'matchRowHeights').mockImplementation((alsoRead) => {
			log.push('natural heights')
			alsoRead()
			log.push('stretch written')
			return new Map()
		})
		jest.spyOn(wrapper.vm, 'contentFitReads').mockImplementation((cell) => {
			log.push('read ' + cell.getAttribute('gs-id'))
			return null
		})
		// A new run: the mount's own matching is over.
		await new Promise((resolve) => setTimeout(resolve))
		wrapper.vm.resizeCellsMeasuredFirst(new Set([el('a'), el('b')]))
		expect(log).toEqual(['natural heights', 'read a', 'read b', 'stretch written'])
		expect(wrapper.vm.matchRowHeights).toHaveBeenCalledTimes(1)
	})

	it('counts a stretched card at its stretch, plus padding and border when it is not border-box', () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: LAYOUT } })
		const child = document.createElement('div')
		const reads = { cell: 50, child, padding: 0, height: 120, boxExtra: 10 }
		const node = { h: 2 }
		expect(wrapper.vm.fitWithStretch(reads, node, null).rows).toBe(3)
		expect(wrapper.vm.fitWithStretch(reads, node, new Map([[child, 200]])).rows).toBe(5)
		expect(wrapper.vm.fitWithStretch({ ...reads, height: 260 }, node, new Map([[child, 200]])).rows).toBe(6)
		expect(wrapper.vm.fitWithStretch(null, node, null)).toBeNull()
	})
})
