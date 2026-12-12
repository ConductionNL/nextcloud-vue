/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetPicker: the shared Add widget gallery (shared-widget-gallery
 * REQ-SWG-001 to REQ-SWG-006, REQ-SWG-008, REQ-SWG-010).
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnWidgetPicker from '../../src/dialogs/CnWidgetPicker.vue'

const catalogue = [
	{ type: 'calendar', title: 'Calendar', line: 'Your appointments', kind: 'data', size: { w: 4, h: 3 } },
	{ type: 'notes', title: 'Notes', line: 'Short notes', kind: 'content', size: { w: 4, h: 3 } },
	{ type: 'heading', title: 'Kop', line: 'A heading', kind: 'content', synonyms: ['titel'], size: { w: 12, h: 1 } },
	{ type: 'embed', title: 'Embedded page', kind: 'content', unavailable: { reason: 'Not allowed for your role' } },
	{ type: 'tile', title: 'App or link tile', kind: 'content', opensForm: true },
]

// 12 columns: rows 1-2 are full, so the first free 4 by 3 spot is column 7, row 3.
const placements = [
	{ id: 'a', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2, title: 'Welkom' },
	{ id: 'b', gridX: 0, gridY: 2, gridWidth: 6, gridHeight: 2, title: 'Nieuws' },
]

/**
 * @param {object} props Extra props.
 * @param {object} slots Slots.
 * @return {object} The wrapper.
 */
function mountPicker(props = {}, slots = {}) {
	return mount(CnWidgetPicker, {
		props: { open: true, kicker: 'Mijn werkplek', catalogue, placements, ...props },
		slots,
		attachTo: document.body,
	})
}

/**
 * @param {object} wrapper The picker.
 * @return {string[]} The types of the cards shown.
 */
function shown(wrapper) {
	return wrapper.findAll('[data-testid^="cn-widget-picker-card-"]')
		.filter((el) => el.attributes('role') === 'button')
		.map((el) => el.attributes('data-testid').replace('cn-widget-picker-card-', ''))
}

/**
 * @param {object} wrapper The picker.
 * @param {string} type A card's type.
 * @return {object} The card.
 */
function card(wrapper, type) {
	return wrapper.find(`[data-testid="cn-widget-picker-card-${type}"]`)
}

describe('CnWidgetPicker', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('shows the host catalogue, the kicker and All with each kind and its count', () => {
		const wrapper = mountPicker()
		expect(shown(wrapper)).toEqual(['calendar', 'notes', 'heading', 'embed', 'tile'])
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-all"]').text()).toContain('5')
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-content"]').text()).toContain('4')
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').attributes('disabled')).toBeDefined()
	})

	it('two hosts, two catalogues', () => {
		const other = mountPicker({ catalogue: [{ type: 'nav', title: 'Menu', kind: 'nav' }] })
		expect(shown(other)).toEqual(['nav'])
	})

	it('a kind narrows the cards', async () => {
		const wrapper = mountPicker()
		await wrapper.find('[data-testid="cn-widget-picker-kind-data"]').trigger('click')
		expect(shown(wrapper)).toEqual(['calendar'])
	})

	it('a synonym finds the card, ignoring case and diacritics, and the count is announced', async () => {
		const wrapper = mountPicker()
		wrapper.vm.query = 'TÍTEL'
		await wrapper.vm.$nextTick()
		expect(shown(wrapper)).toEqual(['heading'])
		expect(wrapper.find('[data-testid="cn-widget-picker-hits"]').text()).toContain('1 widget found')
	})

	it('nothing matches: says so and shows no section', async () => {
		const wrapper = mountPicker({ sections: [{ id: 's', label: 'Section' }] })
		wrapper.vm.query = 'zzz'
		await wrapper.vm.$nextTick()
		expect(wrapper.find('[data-testid="cn-widget-picker-empty"]').text()).toBe('No widgets found')
		expect(wrapper.find('.cn-widget-picker__section-title').exists()).toBe(false)
	})

	it('a click only selects', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'calendar').trigger('click')
		expect(card(wrapper, 'calendar').attributes('aria-pressed')).toBe('true')
		expect(wrapper.emitted('add')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').attributes('disabled')).toBeUndefined()
	})

	it('Add widget places at the first free spot and the picker stays open', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'calendar').trigger('click')
		await wrapper.find('[data-testid="cn-widget-picker-add"]').trigger('click')
		expect(wrapper.emitted('add')[0][0].spot).toEqual({ x: 6, y: 2, w: 4, h: 3, makeRoom: false })
		expect(wrapper.emitted('add')[0][0].card.type).toBe('calendar')
		expect(wrapper.emitted('close')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-picker"]').exists()).toBe(true)
	})

	it('a double click places at once', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'notes').trigger('dblclick')
		expect(wrapper.emitted('add')[0][0]).toMatchObject({ card: { type: 'notes' }, spot: { x: 6, y: 2 } })
	})

	it('an unavailable card shows its reason and cannot be chosen, placed or dragged', async () => {
		const wrapper = mountPicker()
		const embed = card(wrapper, 'embed')
		expect(embed.attributes('aria-disabled')).toBe('true')
		expect(embed.text()).toContain('Not allowed for your role')
		await embed.trigger('click')
		await embed.trigger('dblclick')
		await embed.trigger('keydown', { key: 'Enter' })
		await embed.trigger('dragstart')
		expect(embed.attributes('aria-pressed')).toBe('false')
		expect(wrapper.emitted('add')).toBeUndefined()
		expect(wrapper.emitted('drag-start')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-picker-add-at"]').exists()).toBe(false)
	})

	it('Enter opens Add at… with the spots in the labels, in order', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'calendar').trigger('keydown', { key: 'Enter' })
		const menu = wrapper.find('[data-testid="cn-widget-picker-add-at"]')
		expect(menu.text()).toContain('Add Calendar at')
		const items = menu.findAll('[role="menuitem"]').map((item) => item.text())
		expect(items).toEqual([
			'First free spot: column 7, row 3',
			'Top, the dashboard shifts down',
			'Bottom, after Nieuws',
			'Choose column and row…',
		])
		await menu.find('[data-testid="cn-widget-picker-add-at-free"]').trigger('click')
		expect(wrapper.emitted('add')[0][0].spot).toEqual({ x: 6, y: 2, w: 4, h: 3, makeRoom: false })
	})

	it('Choose column and row starts a keyboard placement', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'calendar').trigger('keydown', { key: 'Enter' })
		await wrapper.find('[data-testid="cn-widget-picker-add-at-choose"]').trigger('click')
		expect(wrapper.emitted('drag-start')[0][0]).toMatchObject({ keyboard: true, start: { x: 6, y: 2 }, size: { w: 4, h: 3 } })
		expect(wrapper.find('[data-testid="cn-widget-picker-tray"]').exists()).toBe(true)
		wrapper.vm.endDrag()
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		expect(wrapper.find('[data-testid="cn-widget-picker"]').exists()).toBe(true)
	})

	it('a drag collapses the window to a tray without a backdrop, and Escape brings it back', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'calendar').trigger('dragstart', { dataTransfer: { setData: () => {} } })
		expect(wrapper.emitted('drag-start')[0][0]).toMatchObject({ card: { type: 'calendar' }, size: { w: 4, h: 3 }, keyboard: false })
		const tray = wrapper.find('[data-testid="cn-widget-picker-tray"]')
		expect(tray.exists()).toBe(true)
		expect(tray.text()).toContain('Add widget, collapsed while dragging')
		expect(tray.text()).toContain('The window comes back when you drop or press Esc.')
		expect(tray.text()).toContain('Drag a card into place.')
		expect(tray.text()).not.toMatch(/dashboard/i)
		expect(wrapper.find('[data-testid="cn-widget-picker"]').exists()).toBe(false)
		expect(document.querySelector('.modal-mask, .cn-dialog__backdrop')).toBeNull()
		await tray.trigger('keydown', { key: 'Escape' })
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		expect(wrapper.emitted('add')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-picker"]').exists()).toBe(true)
	})

	it('a drop anywhere ends the drag', async () => {
		jest.useFakeTimers()
		const wrapper = mountPicker()
		await card(wrapper, 'notes').trigger('dragstart', { dataTransfer: { setData: () => {} } })
		window.dispatchEvent(new Event('drop'))
		jest.runAllTimers()
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('drag-end')).toHaveLength(1)
		jest.useRealTimers()
	})

	it('a card with a form shows the host form until back', async () => {
		const wrapper = mountPicker({}, {
			'card-form': (scope) => h('div', { 'data-testid': 'tile-form', onClick: scope.back }, scope.card.title),
		})
		await card(wrapper, 'tile').trigger('click')
		expect(wrapper.emitted('card-form')[0][0].card.type).toBe('tile')
		expect(wrapper.find('[data-testid="tile-form"]').text()).toBe('App or link tile')
		await wrapper.find('[data-testid="tile-form"]').trigger('click')
		expect(shown(wrapper)).toContain('calendar')
	})

	it('drops its own footer while a card form shows, and brings it back on back (launchpad#3497)', async () => {
		const wrapper = mountPicker({}, {
			'card-form': (scope) => h('div', { 'data-testid': 'tile-form', onClick: scope.back }, scope.card.title),
		})
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').exists()).toBe(true)
		await card(wrapper, 'tile').trigger('click')
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-widget-picker-cancel"]').exists()).toBe(false)
		await wrapper.find('[data-testid="tile-form"]').trigger('click')
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').exists()).toBe(true)
	})

	it('shows card-form-actions in the footer while a card form shows', async () => {
		const wrapper = mountPicker({}, {
			'card-form': (scope) => h('div', { 'data-testid': 'tile-form' }, scope.card.title),
			'card-form-actions': (scope) => h('button', { 'data-testid': 'form-save' }, scope.card.title),
		})
		await card(wrapper, 'tile').trigger('click')
		expect(wrapper.find('[data-testid="form-save"]').text()).toBe('App or link tile')
	})

	it('shows every badge of a card, and a single badge as before (launchpad#3785)', () => {
		const wrapper = mountPicker({
			catalogue: [
				{ type: 'teams', title: 'Teams', kind: 'apps', badges: ['Already added', 'Older widget type'] },
				{ type: 'news', title: 'News', kind: 'apps', badge: 'Already added' },
				{ type: 'links', title: 'Links', kind: 'apps', badges: [], badge: 'Older widget type' },
			],
		})
		const badges = (type) => card(wrapper, type).findAll('[data-testid="cn-widget-picker-card-badge"]').map((el) => el.text())
		expect(badges('teams')).toEqual(['Already added', 'Older widget type'])
		expect(badges('news')).toEqual(['Already added'])
		expect(badges('links')).toEqual(['Older widget type'])
	})

	it('shows a badge text once when a card lists it twice', () => {
		const wrapper = mountPicker({
			catalogue: [{ type: 'teams', title: 'Teams', kind: 'apps', badges: ['New', 'Already added', 'New'] }],
		})
		const badges = card(wrapper, 'teams').findAll('[data-testid="cn-widget-picker-card-badge"]').map((el) => el.text())
		expect(badges).toEqual(['New', 'Already added'])
	})

	it('renders no slot areas without slot content', () => {
		const wrapper = mountPicker()
		expect(wrapper.find('[data-testid="before"]').exists()).toBe(false)
		const withSlots = mountPicker({}, { 'before-search': '<p data-testid="before">Hi</p>', 'after-sections': '<p data-testid="after">Ask</p>' })
		expect(withSlots.find('[data-testid="before"]').exists()).toBe(true)
		expect(withSlots.find('[data-testid="after"]').exists()).toBe(true)
	})

	it('Escape in the search closes the picker (NcModal skips Escape in a text field)', async () => {
		const wrapper = mountPicker()
		const input = wrapper.find('[data-testid="cn-widget-picker-search"]')
		expect(input.exists()).toBe(true)
		await input.trigger('keydown', { key: 'Escape' })
		expect(wrapper.emitted('close')).toHaveLength(1)
		expect(wrapper.emitted('add')).toBeUndefined()
	})

	it('Cancel closes without adding', async () => {
		const wrapper = mountPicker()
		await card(wrapper, 'calendar').trigger('click')
		await wrapper.find('[data-testid="cn-widget-picker-cancel"]').trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)
		expect(wrapper.emitted('add')).toBeUndefined()
	})

	it('opens afresh by default: search, kind and chosen card are reset', async () => {
		const wrapper = mountPicker()
		wrapper.vm.query = 'cal'
		await wrapper.find('[data-testid="cn-widget-picker-kind-data"]').trigger('click')
		await card(wrapper, 'calendar').trigger('click')
		await wrapper.setProps({ open: false })
		await wrapper.setProps({ open: true })
		expect(wrapper.vm.query).toBe('')
		expect(wrapper.vm.chosenKind).toBe('all')
		expect(wrapper.vm.chosenKey).toBe('')
	})

	it('resume keeps the search, kind and chosen card and focuses that card (launchpad#3500)', async () => {
		jest.useFakeTimers()
		try {
			const wrapper = mountPicker()
			wrapper.vm.query = 'cal'
			await wrapper.find('[data-testid="cn-widget-picker-kind-data"]').trigger('click')
			await card(wrapper, 'calendar').trigger('click')
			await wrapper.setProps({ open: false })
			await wrapper.setProps({ open: true, resume: true })
			expect(wrapper.vm.query).toBe('cal')
			expect(wrapper.vm.chosenKind).toBe('data')
			expect(card(wrapper, 'calendar').attributes('aria-pressed')).toBe('true')
			await wrapper.vm.$nextTick()
			jest.runAllTimers()
			expect(document.activeElement).toBe(card(wrapper, 'calendar').element)
		} finally {
			jest.useRealTimers()
		}
	})

	it('resume without a chosen card focuses the search field', async () => {
		jest.useFakeTimers()
		try {
			const wrapper = mountPicker()
			wrapper.vm.query = 'no'
			await wrapper.setProps({ open: false })
			await wrapper.setProps({ open: true, resume: true })
			await wrapper.vm.$nextTick()
			// The NcTextField stub draws no input: give it the one the real field has.
			const input = document.createElement('input')
			wrapper.vm.$refs.search.$el.appendChild(input)
			jest.runAllTimers()
			expect(wrapper.vm.query).toBe('no')
			expect(document.activeElement).toBe(input)
		} finally {
			jest.useRealTimers()
		}
	})
})
