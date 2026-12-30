/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The dialog shell against the real NcDialog (dialog-shell task 1.2): axe on
 * an open CnDialog in both looks, and the dialog's accessible name is its
 * visible title, announced once.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-015-accessibility-focus-trap-aria-and-dismissal-prevention-during-loading
 */

const { h, nextTick } = require('vue')
const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')
const CnDialog = require('../../src/components/CnDialog/CnDialog.vue').default

/** Let NcModal mount its teleported content and CnDialog relabel it. */
async function settle() {
	for (let i = 0; i < 5; i++) {
		await nextTick()
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

describe('CnDialog shell — accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
		document.body.innerHTML = ''
	})

	for (const look of ['nextcloud', 'board']) {
		it(`has no WCAG 2.1 AA violations in the ${look} look`, async () => {
			wrapper = mountAttached(CnDialog, {
				propsData: { name: 'Delete dashboard', kicker: 'Permits team', look },
				slots: { default: () => h('p', 'Delete Permits team? This cannot be undone.') },
			})
			await settle()
			await expectAccessible(wrapper)
		})

		it(`is named by its visible title, once, in the ${look} look`, async () => {
			wrapper = mountAttached(CnDialog, {
				propsData: { name: 'Delete dashboard', kicker: 'Permits team', look },
				slots: { default: () => h('p', 'Body') },
			})
			await settle()
			const title = document.querySelector('[data-testid="cn-dialog-title"]')
			expect(title).not.toBeNull()
			expect(title.tagName).toBe('H2')
			const dialog = title.closest('[role="dialog"]')
			expect(dialog).not.toBeNull()
			expect(dialog.getAttribute('aria-labelledby')).toBe(title.id)
			expect(document.getElementById(dialog.getAttribute('aria-labelledby')).textContent.trim()).toBe('Delete dashboard')
			const ncHeading = dialog.querySelector('.dialog__name')
			expect(ncHeading.getAttribute('aria-hidden')).toBe('true')
			// The kicker is not part of the name and not a heading.
			expect(title.textContent).not.toContain('Permits team')
			const headings = [...dialog.querySelectorAll('h1,h2,h3,h4')].filter((el) => el.getAttribute('aria-hidden') !== 'true')
			expect(headings).toHaveLength(1)
		})
	}
})
