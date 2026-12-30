/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Board-look folder tabs keep one row: the tabs that do not fit the strip's
 * width are hidden under a last "More" tab; a section picked there opens and
 * the last tab carries its name (board Tabs, design-system#1344). jsdom has no
 * layout, so the widths are stubbed: every tab is 100px, the strip as wide as
 * the test says, the last tab's chevron 16px.
 *
 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnTab from '../../src/components/CnTabs/CnTab.vue'
import CnTabs from '../../src/components/CnTabs/CnTabs.vue'

const TITLES = ['Overview', 'Branches', 'Officers', 'Owners', 'Cases', 'Contacts', 'Persons', 'Files', 'History']

let stripWidth = 1000
const realRect = Element.prototype.getBoundingClientRect
const realClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')

beforeAll(() => {
	Element.prototype.getBoundingClientRect = function() {
		if (this.getAttribute && this.getAttribute('role') === 'tab') {
			return { width: 100, height: 37, top: 0, left: 0, right: 100, bottom: 37 }
		}
		if (this.classList && this.classList.contains('cn-tabs__more-chevron')) {
			return { width: 16, height: 16, top: 0, left: 0, right: 16, bottom: 16 }
		}
		return realRect.call(this)
	}
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
		configurable: true,
		get() {
			return this.classList && this.classList.contains('cn-tabs__strip') ? stripWidth : 0
		},
	})
})

afterAll(() => {
	Element.prototype.getBoundingClientRect = realRect
	if (realClientWidth) {
		Object.defineProperty(HTMLElement.prototype, 'clientWidth', realClientWidth)
	}
})

async function settle() {
	for (let i = 0; i < 4; i++) {
		await nextTick()
	}
}

function mountStrip(width, { look = 'board', fitWidth = true, attach = false } = {}) {
	stripWidth = width
	return mount({
		components: { CnTabs, CnTab },
		template: `<CnTabs aria-label="Organisation" :fit-width="fitWidth">
			<CnTab v-for="title in titles" :key="title" :title="title">{{ title }} panel</CnTab>
		</CnTabs>`,
		data: () => ({ titles: TITLES, fitWidth }),
	}, { attachTo: attach ? document.body : undefined, global: { provide: look ? { cnLook: look } : {} } })
}

const stripTitles = (w) => w.findAll('[role="tab"]').map((t) => t.text().replace(/\s+/g, ' ').trim())
const menuTitles = (w) => w.findAll('[data-testid="cn-tabs-fit-more-item"]').map((t) => t.text().replace(/\s+/g, ' ').trim())
const visiblePanel = (w) => w.findAll('[role="tabpanel"]').filter((p) => p.isVisible() && p.text()).map((p) => p.text().trim())

async function pick(w, title) {
	if (!w.find('[data-testid="cn-tabs-fit-menu"]').exists()) {
		await w.find('[data-testid="cn-tabs-fit-more-chevron"]').trigger('click')
		await settle()
	}
	const item = w.findAll('[data-testid="cn-tabs-fit-more-item"]').find((b) => b.text().startsWith(title))
	await item.trigger('click')
	await settle()
}

describe('CnTabs fits the width in the board look', () => {
	it('keeps every tab and draws no More tab when they all fit', async () => {
		const w = mountStrip(2000)
		await settle()
		expect(stripTitles(w)).toEqual(TITLES)
		expect(w.find('[data-testid="cn-tabs-fit-more"]').exists()).toBe(false)
	})

	it('hides the tabs that do not fit under a last More tab inside the tablist', async () => {
		// 520px: three 100px tabs (3 x 104) plus room for the widest hidden label (100 + 16 chevron).
		const w = mountStrip(520)
		await settle()
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'More'])
		const more = w.find('[role="tablist"] [data-testid="cn-tabs-fit-more"]')
		expect(more.attributes('role')).toBe('tab')
		expect(more.attributes('aria-haspopup')).toBe('menu')
		expect(more.attributes('aria-expanded')).toBe('false')
		expect(w.find('[data-testid="cn-tabs-fit-menu"]').exists()).toBe(false)
		expect(w.find('.cn-tabs').classes()).toContain('cn-tabs--fit')
	})

	it('opens a menu of the hidden sections, in order, from the More tab', async () => {
		const w = mountStrip(520)
		await settle()
		await w.find('[data-testid="cn-tabs-fit-more"]').trigger('click')
		await settle()
		expect(w.find('[data-testid="cn-tabs-fit-more"]').attributes('aria-expanded')).toBe('true')
		expect(w.find('[data-testid="cn-tabs-fit-menu"]').attributes('role')).toBe('menu')
		expect(menuTitles(w)).toEqual(['Owners', 'Cases', 'Contacts', 'Persons', 'Files', 'History'])
	})

	it('holds the menu to the room above the window\'s bottom edge, so a long list scrolls', async () => {
		const realHeight = window.innerHeight
		try {
			// The More tab's bottom is at 37px, so the menu starts at 41px.
			window.innerHeight = 300
			const w = mountStrip(520)
			await settle()
			await w.find('[data-testid="cn-tabs-fit-more"]').trigger('click')
			await settle()
			expect(w.find('[data-testid="cn-tabs-fit-menu"]').element.style.maxHeight).toBe('251px')
			await w.find('[data-testid="cn-tabs-fit-menu"]').trigger('keydown', { key: 'Escape' })
			await settle()

			// Near the bottom edge it keeps room for about three items.
			window.innerHeight = 100
			await w.find('[data-testid="cn-tabs-fit-more"]').trigger('click')
			await settle()
			expect(w.find('[data-testid="cn-tabs-fit-menu"]').element.style.maxHeight).toBe('120px')
		} finally {
			window.innerHeight = realHeight
		}
	})

	it('a picked section opens and the last tab takes its name; the visible tabs do not move', async () => {
		const w = mountStrip(520)
		await settle()
		await pick(w, 'Contacts')
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'Contacts'])
		const last = w.find('[data-testid="cn-tabs-fit-more"]')
		expect(last.attributes('aria-selected')).toBe('true')
		expect(last.classes()).toContain('cn-tabs__nav-item--active')
		expect(w.find('[data-testid="cn-tabs-fit-menu"]').exists()).toBe(false)
		expect(visiblePanel(w)).toEqual(['Contacts panel'])
		// The panel is labelled by the last tab.
		const panel = w.findAll('[role="tabpanel"]').find((p) => p.text().trim() === 'Contacts panel')
		expect(panel.attributes('aria-labelledby')).toBe(last.attributes('id'))
		await w.find('[data-testid="cn-tabs-fit-more"]').trigger('click')
		await settle()
		expect(menuTitles(w)).toEqual(['Owners', 'Cases', 'Persons', 'Files', 'History'])
	})

	it('keeps the given name, closed, when another tab opens, and reopens it in one click', async () => {
		const w = mountStrip(520)
		await settle()
		await pick(w, 'Files')
		await w.findAll('[role="tab"]').at(0).trigger('click')
		await settle()
		const last = w.find('[data-testid="cn-tabs-fit-more"]')
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'Files'])
		expect(last.attributes('aria-selected')).toBe('false')
		await last.trigger('click')
		await settle()
		expect(visiblePanel(w)).toEqual(['Files panel'])
		expect(w.find('[data-testid="cn-tabs-fit-menu"]').exists()).toBe(false)
	})

	it('Escape closes the menu onto the last tab', async () => {
		const w = mountStrip(520)
		await settle()
		await w.find('[data-testid="cn-tabs-fit-more"]').trigger('click')
		await settle()
		await w.find('[data-testid="cn-tabs-fit-more-item"]').trigger('keydown', { key: 'Escape' })
		await settle()
		expect(w.find('[data-testid="cn-tabs-fit-menu"]').exists()).toBe(false)
	})

	it('the arrow keys reach the More tab, and ArrowDown on it opens the menu', async () => {
		const w = mountStrip(520, { attach: true })
		await settle()
		await w.findAll('[role="tab"]').at(2).trigger('click')
		await settle()
		await w.findAll('[role="tab"]').at(2).trigger('keydown', { key: 'ArrowRight' })
		await settle()
		const more = w.find('[data-testid="cn-tabs-fit-more"]')
		expect(document.activeElement).toBe(more.element)
		await more.trigger('keydown', { key: 'ArrowDown' })
		await settle()
		expect(w.find('[data-testid="cn-tabs-fit-menu"]').exists()).toBe(true)
		w.unmount()
	})

	it('wraps as before with fitWidth off', async () => {
		const w = mountStrip(520, { fitWidth: false })
		await settle()
		expect(stripTitles(w)).toEqual(TITLES)
		expect(w.find('.cn-tabs').classes()).not.toContain('cn-tabs--fit')
	})

	it('leaves the Nextcloud look alone', async () => {
		const w = mountStrip(520, { look: null })
		await settle()
		expect(stripTitles(w)).toEqual(TITLES)
		expect(w.find('[data-testid="cn-tabs-fit-more"]').exists()).toBe(false)
	})
})
