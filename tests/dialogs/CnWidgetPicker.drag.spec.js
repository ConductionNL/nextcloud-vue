/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetPicker's side of dragging a card onto a grid and of Add at…
 * (shared-widget-gallery REQ-SWG-006, REQ-SWG-008, task 4.2), ported from
 * launchpad's `WidgetPickerModal.dragAndAddAt.spec.js` onto the kit's
 * events: a placeable card is draggable and tells the host what it drags;
 * a choice in Add at… hands the host the spot and the picker stays open;
 * after a drop the window comes back; the tray marks the dragged card.
 * Whether the grid takes the pointer during a drag (elementFromPoint) needs
 * a real layout engine and lives in each adopting app's Playwright test.
 */

import { mount } from '@vue/test-utils'
import CnWidgetPicker from '../../src/dialogs/CnWidgetPicker.vue'

const catalogue = [
	{ type: 'notes', title: 'Notes', kind: 'content', size: { w: 4, h: 3 } },
	{ type: 'embed', title: 'Embedded page', kind: 'content', unavailable: { reason: 'Not allowed for your role' } },
]

const placements = [
	{ id: 1, gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2, title: 'Welkom' },
	{ id: 2, gridX: 0, gridY: 2, gridWidth: 6, gridHeight: 4, title: 'Mijn zaken' },
]

/**
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountPicker(props = {}) {
	return mount(CnWidgetPicker, {
		props: { open: true, kicker: 'Mijn werkplek', catalogue, placements, columns: 12, ...props },
		attachTo: document.body,
	})
}

/**
 * @param {object} wrapper The picker.
 * @param {string} type A card's type.
 * @return {object} The card.
 */
function card(wrapper, type) {
	return wrapper.find(`[data-testid="cn-widget-picker-card-${type}"]`)
}

/**
 * @param {object} wrapper The picker.
 * @return {Promise<void>}
 */
async function openAddAt(wrapper) {
	await card(wrapper, 'notes').trigger('keydown', { key: 'Enter' })
}

describe('CnWidgetPicker drag and Add at…', () => {
	afterEach(() => {
		jest.useRealTimers()
		document.body.innerHTML = ''
	})

	it('lets a placeable card be dragged, tells the host its size, and ends on the dragend', async () => {
		jest.useFakeTimers()
		const wrapper = mountPicker()
		expect(card(wrapper, 'notes').attributes('draggable')).toBe('true')
		expect(card(wrapper, 'embed').attributes('draggable')).toBe('false')

		const dataTransfer = { setData: jest.fn(), effectAllowed: '' }
		await card(wrapper, 'notes').trigger('dragstart', { dataTransfer })
		expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'notes')
		expect(dataTransfer.effectAllowed).toBe('copy')
		const [drag] = wrapper.emitted('drag-start')[0]
		expect(drag).toMatchObject({ card: { type: 'notes', title: 'Notes' }, size: { w: 4, h: 3 }, keyboard: false, start: null })

		window.dispatchEvent(new Event('dragend'))
		jest.runAllTimers()
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		expect(wrapper.find('[data-testid="cn-widget-picker"]').exists()).toBe(true)
	})

	it('names the card in the Add at… heading and the bottom spot after the last widget', async () => {
		const wrapper = mountPicker()
		await openAddAt(wrapper)
		const menu = wrapper.find('[data-testid="cn-widget-picker-add-at"]')
		const list = menu.find('[role="menu"]')
		const heading = menu.find(`#${list.attributes('aria-labelledby')}`)
		expect(heading.text()).toBe('Add Notes at')
		const items = list.findAll('[role="menuitem"]').map((item) => item.text())
		expect(items[0]).toMatch(/^First free spot: column \d+, row \d+$/)
		expect(items.slice(1)).toEqual(['Top, the dashboard shifts down', 'Bottom, after Mijn zaken', 'Choose column and row…'])
	})

	it('Bottom hands the host the spot below the last widget and the picker stays open', async () => {
		const wrapper = mountPicker()
		await openAddAt(wrapper)
		await wrapper.find('[data-testid="cn-widget-picker-add-at-bottom"]').trigger('click')
		expect(wrapper.emitted('add')[0][0]).toMatchObject({ card: { type: 'notes' }, spot: { x: 0, y: 6, w: 4, h: 3, makeRoom: false } })
		expect(wrapper.emitted('close')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-picker-add-at"]').exists()).toBe(false)
		await wrapper.vm.$nextTick()
		expect(document.activeElement).toBe(card(wrapper, 'notes').element)
	})

	it('Top asks the host to move the dashboard down', async () => {
		const wrapper = mountPicker()
		await openAddAt(wrapper)
		await wrapper.find('[data-testid="cn-widget-picker-add-at-top"]').trigger('click')
		expect(wrapper.emitted('add')[0][0].spot).toMatchObject({ x: 0, y: 0, makeRoom: 'all' })
	})

	it('Choose column and row hands the host a keyboard placement without placing', async () => {
		const wrapper = mountPicker()
		await openAddAt(wrapper)
		await wrapper.find('[data-testid="cn-widget-picker-add-at-choose"]').trigger('click')
		expect(wrapper.emitted('drag-start')[0][0]).toMatchObject({ card: { title: 'Notes' }, keyboard: true })
		expect(wrapper.emitted('add')).toBeUndefined()
	})

	it('Escape in Add at… goes back to the card without placing', async () => {
		const wrapper = mountPicker()
		await openAddAt(wrapper)
		await wrapper.find('[data-testid="cn-widget-picker-add-at"]').trigger('keydown', { key: 'Escape' })
		expect(wrapper.find('[data-testid="cn-widget-picker-add-at"]').exists()).toBe(false)
		expect(wrapper.emitted('add')).toBeUndefined()
		await wrapper.vm.$nextTick()
		expect(document.activeElement).toBe(card(wrapper, 'notes').element)
	})

	it('marks the dragged card in the tray, and a drop on the host grid keeps the picker open', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'notes').trigger('dragstart', { dataTransfer: { setData: () => {} } })
		const tray = wrapper.find('[data-testid="cn-widget-picker-tray"]')
		expect(tray.text()).toContain('Mijn werkplek')
		expect(tray.find('.cn-widget-picker-tray__card--dragged').text()).toBe('Notes')

		// The host's drop outline places the card and ends the drag.
		wrapper.vm.endDrag()
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		expect(wrapper.emitted('close')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-picker"]').exists()).toBe(true)
	})

	it('the tray\'s Add at… brings the window back with the menu for the dragged card', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'notes').trigger('dragstart', { dataTransfer: { setData: () => {} } })
		await wrapper.find('[data-testid="cn-widget-picker-tray-add-at"]').trigger('click')
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		expect(wrapper.find('[data-testid="cn-widget-picker-add-at"]').text()).toContain('Add Notes at')
	})

	it('the tray\'s Close ends the drag and closes the picker', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'notes').trigger('dragstart', { dataTransfer: { setData: () => {} } })
		await wrapper.find('[data-testid="cn-widget-picker-tray-close"]').trigger('click')
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		expect(wrapper.emitted('close')).toHaveLength(1)
		expect(wrapper.emitted('add')).toBeUndefined()
	})
})
