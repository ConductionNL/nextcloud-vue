/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnDialog's head (dialog shell): the header and the `tabs` slot render
 * together in one head, ahead of the body, so they stay put while the body
 * scrolls. Where the head lands on screen is covered by
 * e2e/dialog-one-scroll.e2e.js.
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnDialog from '../../src/components/CnDialog/CnDialog.vue'

function mountDialog(props = {}, slots = {}) {
	return mount(CnDialog, {
		props: { name: 'Dashboard settings', ...props },
		slots: { default: () => h('p', { class: 'body' }, 'Body'), ...slots },
	})
}

const head = (w) => w.find('[data-testid="cn-dialog-head"]')

describe('CnDialog head', () => {
	it('holds the header and the tab strip, ahead of the body', () => {
		const w = mountDialog({ kicker: 'My Dashboard' }, {
			tabs: () => h('ul', { role: 'tablist', class: 'tabs' }),
		})
		expect(head(w).exists()).toBe(true)
		expect(head(w).find('[data-testid="cn-dialog-title"]').text()).toBe('Dashboard settings')
		expect(head(w).find('.tabs').exists()).toBe(true)
		expect(head(w).find('.body').exists()).toBe(false)
		const html = w.html()
		expect(html.indexOf('cn-dialog-head')).toBeLessThan(html.indexOf('class="body"'))
	})

	it('holds a header slot in place of the shell header', () => {
		const w = mountDialog({}, { header: () => h('div', { class: 'own-header' }) })
		expect(head(w).find('.own-header').exists()).toBe(true)
		expect(head(w).find('[data-testid="cn-dialog-title"]').exists()).toBe(false)
	})

	it('draws a head for tabs alone in a headless dialog', () => {
		const w = mountDialog({ headless: true }, { tabs: () => h('ul', { class: 'tabs' }) })
		expect(head(w).find('.tabs').exists()).toBe(true)
		expect(head(w).find('[data-testid="cn-dialog-title"]').exists()).toBe(false)
	})

	it('draws no head in a headless dialog without tabs', () => {
		expect(head(mountDialog({ headless: true })).exists()).toBe(false)
	})
})
