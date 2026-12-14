/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetDropOutline (shared-widget-gallery REQ-SWG-007).
 */

import { mount } from '@vue/test-utils'
import CnWidgetDropOutline from '../../src/components/CnWidgetDropOutline/CnWidgetDropOutline.vue'

/**
 * A grid element 1200 px wide at the page's top left.
 *
 * @param {number} cellHeight The row height it names.
 * @return {HTMLElement}
 */
function grid(cellHeight) {
	const el = document.createElement('div')
	el.dataset.cellHeight = String(cellHeight)
	el.dataset.margin = '8'
	el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1200, bottom: 800, width: 1200, height: 800 })
	return el
}

const placements = [{ id: 'a', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2 }]

/**
 * @param {object} props Props.
 * @return {object} The wrapper.
 */
function mountOutline(props = {}) {
	const el = grid(80)
	return mount(CnWidgetDropOutline, { props: { active: true, title: 'Calendar', size: { w: 4, h: 3 }, placements, gridElement: () => el, ...props } })
}

describe('CnWidgetDropOutline', () => {
	it('over free cells: outlines them and says nothing shifts, the drop names the spot', async () => {
		const wrapper = mountOutline()
		const layer = wrapper.find('[data-testid="cn-widget-drop-outline-layer"]')
		await layer.trigger('dragover', { clientX: 650, clientY: 170 })
		expect(wrapper.text()).toContain('Calendar goes here')
		expect(wrapper.find('[data-testid="cn-widget-drop-outline-line"]').text()).toBe('Column 7, row 3 · 4 wide, 3 high · nothing shifts')
		await layer.trigger('drop', { clientX: 650, clientY: 170 })
		expect(wrapper.emitted('drop')[0][0]).toEqual({ x: 6, y: 2, w: 4, h: 3, makeRoom: false })
	})

	it('over taken cells: the widgets below move down', async () => {
		const wrapper = mountOutline()
		await wrapper.find('[data-testid="cn-widget-drop-outline-layer"]').trigger('dragover', { clientX: 10, clientY: 10 })
		expect(wrapper.find('[data-testid="cn-widget-drop-outline-line"]').text()).toContain('widgets below move down')
	})

	it('reads another row height from the grid', async () => {
		const el = grid(40)
		const wrapper = mountOutline({ gridElement: () => el, size: { w: 4, h: 2 } })
		await wrapper.find('[data-testid="cn-widget-drop-outline-layer"]').trigger('dragover', { clientX: 10, clientY: 170 })
		const style = wrapper.find('[data-testid="cn-widget-drop-outline"]').attributes('style')
		expect(style).toContain('height: 72px')
		expect(style).toContain('top: 164px')
	})

	it('a drop outside the grid cancels', async () => {
		const wrapper = mountOutline()
		await wrapper.find('[data-testid="cn-widget-drop-outline-layer"]').trigger('drop', { clientX: 1500, clientY: 10 })
		expect(wrapper.emitted('cancel')).toHaveLength(1)
		expect(wrapper.emitted('drop')).toBeUndefined()
	})

	it('by keyboard: arrows move, Enter places, Escape cancels', async () => {
		const wrapper = mountOutline({ active: false, keyboard: true, start: { x: 6, y: 2 } })
		await wrapper.setProps({ active: true })
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
		expect(wrapper.emitted('drop')[0][0]).toEqual({ x: 6, y: 3, w: 4, h: 3, makeRoom: false })
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
		expect(wrapper.emitted('cancel')).toHaveLength(1)
		wrapper.unmount()
	})
})
