/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Board-look folder tabs keep one row: the tabs that do not fit the strip's
 * width go under a "More…" menu on the last tab, and a tab picked there is
 * drawn last, joined to that menu, until another is picked. jsdom has no
 * layout, so the widths are stubbed: every tab is 100px, the strip as wide as
 * the test says, the "More…" control 80px wide and 36px tall.
 *
 * @spec openspec/changes/board-tabs-fit-the-width/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab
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
		if (this.classList && this.classList.contains('cn-tabs__fit-more')) {
			return { width: 80, height: 36, top: 0, left: 0, right: 80, bottom: 36 }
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

function mountStrip(width, { look = 'board', fitWidth = true } = {}) {
	stripWidth = width
	return mount({
		components: { CnTabs, CnTab },
		template: `<CnTabs aria-label="Organisation" :fit-width="fitWidth">
			<CnTab v-for="title in titles" :key="title" :title="title">{{ title }} panel</CnTab>
		</CnTabs>`,
		data: () => ({ titles: TITLES, fitWidth }),
	}, { global: { provide: look ? { cnLook: look } : {} } })
}

const stripTitles = (w) => w.findAll('[role="tab"]').map((t) => t.text())

describe('CnTabs fits the width in the board look', () => {
	it('keeps every tab and draws no menu when they all fit', async () => {
		const w = mountStrip(2000)
		await settle()
		expect(stripTitles(w)).toEqual(TITLES)
		expect(w.find('[data-testid="cn-tabs-fit-more"]').exists()).toBe(false)
	})

	it('puts the tabs that do not fit under "More…" on the last tab', async () => {
		// 520px: 4 tabs (4 x 104 = 416) plus "More…" (80) fit, a fifth does not.
		const w = mountStrip(520)
		await settle()
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'Owners'])
		const more = w.find('[data-testid="cn-tabs-fit-more"]')
		expect(more.exists()).toBe(true)
		expect(w.find('.cn-tabs__fit-more').classes()).not.toContain('cn-tabs__fit-more--joined')
		// Outside the tablist, so a screen reader does not count it as a tab.
		expect(w.find('[role="tablist"]').find('[data-testid="cn-tabs-fit-more"]').exists()).toBe(false)
		expect(w.find('.cn-tabs').classes()).toContain('cn-tabs--fit')
	})

	it('draws a picked tab last, under its own name, joined to the menu', async () => {
		const w = mountStrip(520)
		await settle()
		const vm = w.findComponent(CnTabs).vm
		const contacts = vm.fitMenuTabs.find((tab) => tab.label === 'Contacts')
		vm.onOverflowPick(contacts)
		await settle()
		// 520 - (100 + 36) leaves room for 3 tabs before the picked one.
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'Contacts'])
		const picked = w.findAll('[role="tab"]').at(3)
		expect(picked.attributes('aria-selected')).toBe('true')
		expect(picked.classes()).toContain('cn-tabs__nav-item--picked')
		expect(w.find('.cn-tabs__fit-more').classes()).toContain('cn-tabs__fit-more--joined')
		expect(w.text()).toContain('Contacts panel')
		expect(vm.fitMenuTabs.map((tab) => tab.label)).toEqual(['Owners', 'Cases', 'Persons', 'Files', 'History'])
	})

	it('picking another tab from the menu replaces the picked one', async () => {
		const w = mountStrip(520)
		await settle()
		const vm = w.findComponent(CnTabs).vm
		vm.onOverflowPick(vm.fitMenuTabs.find((tab) => tab.label === 'Contacts'))
		await settle()
		vm.onOverflowPick(vm.fitMenuTabs.find((tab) => tab.label === 'History'))
		await settle()
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'History'])
		expect(vm.fitMenuTabs.map((tab) => tab.label)).toContain('Contacts')
	})

	it('returns to the plain strip when a tab in it is opened again', async () => {
		const w = mountStrip(520)
		await settle()
		const vm = w.findComponent(CnTabs).vm
		vm.onOverflowPick(vm.fitMenuTabs.find((tab) => tab.label === 'Files'))
		await settle()
		await w.findAll('[role="tab"]').at(0).trigger('click')
		await settle()
		expect(stripTitles(w)).toEqual(['Overview', 'Branches', 'Officers', 'Owners'])
		expect(w.find('.cn-tabs__fit-more').classes()).not.toContain('cn-tabs__fit-more--joined')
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
