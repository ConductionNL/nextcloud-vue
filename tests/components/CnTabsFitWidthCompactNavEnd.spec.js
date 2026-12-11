/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A board strip short of room asks its `#nav-end` content to draw compact
 * before any tab moves under More (dossiq organisation page: six tabs beside
 * a labelled Actions menu folded three of them at 1440 pixels). jsdom has no
 * layout, so widths are stubbed: every tab 100px, the nav-end 100px at full
 * size and 40px compact, the strip what the bar leaves beside it.
 *
 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-the-actions-menu-beside-a-full-strip-gives-up-its-label
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnTab from '../../src/components/CnTabs/CnTab.vue'
import CnTabs from '../../src/components/CnTabs/CnTabs.vue'

const TITLES = ['Overview', 'Cases', 'Contact moments', 'Contact persons', 'Files', 'History']
const NAV_END_FULL = 100
const NAV_END_COMPACT = 40
const BAR_GAP = 8

let barWidth = 1000
const realRect = Element.prototype.getBoundingClientRect
const realClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')

const rect = (width) => ({ width, height: 34, top: 0, left: 0, right: width, bottom: 34 })
const navEndWidth = (el) => (el.classList.contains('cn-tabs__nav-end--compact') ? NAV_END_COMPACT : NAV_END_FULL)

beforeAll(() => {
	Element.prototype.getBoundingClientRect = function() {
		if (this.getAttribute && this.getAttribute('role') === 'tab') {
			return rect(100)
		}
		if (this.classList && this.classList.contains('cn-tabs__nav-end')) {
			return rect(navEndWidth(this))
		}
		if (this.classList && this.classList.contains('cn-tabs__more-chevron')) {
			return rect(16)
		}
		return realRect.call(this)
	}
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
		configurable: true,
		get() {
			if (!this.classList) {
				return 0
			}
			if (this.classList.contains('cn-tabs__bar')) {
				return barWidth
			}
			if (this.classList.contains('cn-tabs__strip')) {
				const end = this.parentElement.querySelector('.cn-tabs__nav-end')
				return barWidth - (end ? BAR_GAP + navEndWidth(end) : 0)
			}
			return 0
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
	for (let i = 0; i < 6; i++) {
		await nextTick()
	}
}

async function mountStrip(width) {
	barWidth = width
	const wrapper = mount({
		components: { CnTabs, CnTab },
		template: `<CnTabs aria-label="Organisation">
			<template #nav-end="{ compact }"><span data-testid="end">{{ compact ? 'icon' : 'Actions' }}</span></template>
			<CnTab v-for="title in titles" :key="title" :title="title">{{ title }} panel</CnTab>
		</CnTabs>`,
		data: () => ({ titles: TITLES }),
	}, { global: { provide: { cnLook: 'board' } } })
	await settle()
	return wrapper
}

const stripTitles = (w) => w.findAll('[role="tab"]').map((t) => t.text().replace(/\s+/g, ' ').trim())

describe('CnTabs asks its nav-end to go compact before folding tabs', () => {
	it('keeps the label while every tab fits beside it', async () => {
		const w = await mountStrip(1000)
		expect(w.find('[data-testid="end"]').text()).toBe('Actions')
		expect(stripTitles(w)).toEqual(TITLES)
		w.unmount()
	})

	it('draws the nav-end compact and every tab on the strip when that makes room', async () => {
		// 6 x 100 + 5 x 4 = 620: not beside the full menu (700 - 8 - 100 = 592), but beside the icon (652).
		const w = await mountStrip(700)
		expect(w.find('[data-testid="end"]').text()).toBe('icon')
		expect(w.find('.cn-tabs__nav-end--compact').exists()).toBe(true)
		expect(stripTitles(w)).toEqual(TITLES)
		expect(w.find('[data-testid="cn-tabs-fit-more"]').exists()).toBe(false)
		w.unmount()
	})

	it('still folds what the compact nav-end leaves no room for', async () => {
		const w = await mountStrip(500)
		expect(w.find('[data-testid="end"]').text()).toBe('icon')
		expect(w.find('[data-testid="cn-tabs-fit-more"]').exists()).toBe(true)
		expect(stripTitles(w).length).toBeLessThan(TITLES.length + 1)
		w.unmount()
	})
})
