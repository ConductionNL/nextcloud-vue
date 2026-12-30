/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The dialog shell's header (dialog-shell tasks 1.1 and 1.2): the kicker and
 * its `eyebrow` alias, the title as an h2 that names the dialog, the header
 * in both looks and the `titleId` slot prop of a replaced header.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-023-the-header-kicker-left-aligned-title-close-in-line
 */

import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import CnDialog from '../../src/components/CnDialog/CnDialog.vue'
import CnDialogHeader from '../../src/components/CnDialogHeader/CnDialogHeader.vue'

const kicker = (w) => w.find('[data-testid="cn-dialog-eyebrow"]')
const title = (w) => w.find('[data-testid="cn-dialog-title"]')

/**
 * An NcDialog as @nextcloud/vue 9 draws it: a role="dialog" element labelled
 * by its own h2 heading, then the content.
 */
const NcDialogLike = {
	name: 'NcDialog',
	inheritAttrs: false,
	props: { name: { type: String, default: '' } },
	setup(props, { slots, attrs }) {
		return () => h('div', { ...attrs, role: 'dialog', 'aria-labelledby': 'nc-heading', 'data-testid': 'nc-dialog' }, [
			h('h2', { id: 'nc-heading', class: 'dialog__name' }, props.name),
			h('div', { class: 'dialog__content' }, slots.default ? slots.default() : []),
		])
	},
}

/**
 * Mount the shell in the document with a real-shaped NcDialog.
 *
 * @param {object} props CnDialog props.
 * @param {object} [slots] Slots.
 * @return {object} the wrapper.
 */
function mountInDocument(props, slots = {}) {
	return mount(CnDialog, {
		props,
		slots: { default: () => h('p', 'Body'), ...slots },
		attachTo: document.body,
		global: { stubs: { NcDialog: NcDialogLike } },
	})
}

describe('CnDialogHeader kicker (REQ-DG-023)', () => {
	it('renders the kicker above the title, as plain text', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Set up widget: Live data', kicker: 'Managementinformatie' } })
		expect(kicker(w).text()).toBe('Managementinformatie')
		expect(kicker(w).element.tagName).toBe('SPAN')
		expect(kicker(w).classes()).toContain('cn-dialog-header__kicker')
		const html = w.html()
		expect(html.indexOf('Managementinformatie')).toBeLessThan(html.indexOf('Set up widget: Live data'))
	})

	it('renders no kicker element without kicker or eyebrow', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Remove member' } })
		expect(kicker(w).exists()).toBe(false)
	})

	it('reads eyebrow when no kicker is given, and prefers kicker over it', () => {
		const alias = mount(CnDialogHeader, { props: { title: 'T', eyebrow: 'Convert · PQ-2026-0417' } })
		expect(kicker(alias).text()).toBe('Convert · PQ-2026-0417')
		const both = mount(CnDialogHeader, { props: { title: 'T', kicker: 'Permits team', eyebrow: 'Old' } })
		expect(kicker(both).text()).toBe('Permits team')
	})

	it('draws the title as an h2 with the given id, not hidden from assistive tech', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Remove member', titleId: 'x-title' } })
		expect(title(w).element.tagName).toBe('H2')
		expect(title(w).attributes('id')).toBe('x-title')
		expect(title(w).attributes('aria-hidden')).toBeUndefined()
	})

	it('draws the title without an id attribute when none is given', () => {
		const w = mount(CnDialogHeader, { props: { title: 'T' } })
		expect(title(w).attributes('id')).toBeUndefined()
	})
})

describe('CnDialog shell header in both looks (REQ-DG-022)', () => {
	it('passes kicker to the header in the Nextcloud look, with the close button in the header row', () => {
		const w = mount(CnDialog, { props: { name: 'Remove member', kicker: 'Permits team' } })
		const header = w.find('[data-testid="cn-dialog-header"]')
		expect(header.exists()).toBe(true)
		expect(kicker(w).text()).toBe('Permits team')
		expect(title(w).text()).toBe('Remove member')
		expect(header.find('.cn-dialog-header__close').exists()).toBe(true)
	})

	it('passes kicker in the board look too', () => {
		const w = mount(CnDialog, { props: { name: 'Remove member', kicker: 'Permits team', look: 'board' } })
		expect(kicker(w).text()).toBe('Permits team')
	})

	it('marks the frame as a shell dialog unless headless', () => {
		const shell = mount(CnDialog, { props: { name: 'T' } })
		expect(shell.findComponent({ name: 'NcDialog' }).classes()).toEqual(expect.arrayContaining(['cn-dialog', 'cn-dialog--shell']))
		const headless = mount(CnDialog, { props: { name: 'T', headless: true } })
		expect(headless.findComponent({ name: 'NcDialog' }).classes()).toContain('cn-dialog')
		expect(headless.findComponent({ name: 'NcDialog' }).classes()).not.toContain('cn-dialog--shell')
	})

	it('gives each dialog its own title id', () => {
		const a = mount(CnDialog, { props: { name: 'A' } })
		const b = mount(CnDialog, { props: { name: 'B' } })
		expect(title(a).attributes('id')).not.toBe(title(b).attributes('id'))
	})
})

describe('CnDialog is labelled by its visible title (REQ-DG-015, D2)', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('points the dialog at the shell title and takes NcDialog\'s heading out of the tree', async () => {
		const w = mountInDocument({ name: 'Delete dashboard', kicker: 'Permits team' })
		await nextTick()
		await nextTick()
		const modal = document.querySelector('[data-testid="nc-dialog"]')
		const id = title(w).attributes('id')
		expect(modal.getAttribute('aria-labelledby')).toBe(id)
		expect(document.getElementById(id).textContent.trim()).toBe('Delete dashboard')
		expect(modal.querySelector('.dialog__name').getAttribute('aria-hidden')).toBe('true')
		w.unmount()
	})

	it('a replaced header that uses titleId keeps the label', async () => {
		const w = mountInDocument({ name: 'Custom' }, {
			header: ({ titleId }) => h('h2', { id: titleId, class: 'mine' }, 'Custom header'),
		})
		await nextTick()
		await nextTick()
		const modal = document.querySelector('[data-testid="nc-dialog"]')
		const slotted = document.querySelector('.mine')
		expect(slotted.id).toMatch(/^cn-dialog-title-\d+$/)
		expect(modal.getAttribute('aria-labelledby')).toBe(slotted.id)
		w.unmount()
	})

	it('a headless dialog keeps NcDialog\'s heading as its name', async () => {
		const w = mountInDocument({ name: 'Settings', headless: true })
		await nextTick()
		await nextTick()
		const modal = document.querySelector('[data-testid="nc-dialog"]')
		expect(modal.getAttribute('aria-labelledby')).toBe('nc-heading')
		expect(modal.querySelector('.dialog__name').hasAttribute('aria-hidden')).toBe(false)
		w.unmount()
	})
})

describe('CnDialog header close (replaces NcModal\'s close button)', () => {
	it('emits closing and tells an update:open listener the dialog closes', async () => {
		const onUpdate = jest.fn()
		const w = mount(CnDialog, { props: { name: 'T' }, attrs: { 'onUpdate:open': onUpdate } })
		await w.find('.cn-dialog-header__close').trigger('click')
		expect(w.emitted('closing')).toHaveLength(1)
		expect(onUpdate).toHaveBeenCalledWith(false)
	})

	it('does nothing while noClose or loading is set', async () => {
		for (const props of [{ noClose: true }, { loading: true }]) {
			const onUpdate = jest.fn()
			const w = mount(CnDialog, { props: { name: 'T', ...props }, attrs: { 'onUpdate:open': onUpdate } })
			w.findComponent(CnDialogHeader).vm.$emit('close')
			await nextTick()
			expect(w.emitted('closing')).toBeUndefined()
			expect(onUpdate).not.toHaveBeenCalled()
		}
	})

	it('emits closing without an update:open listener', async () => {
		const w = mount(CnDialog, { props: { name: 'T' } })
		await w.find('.cn-dialog-header__close').trigger('click')
		expect(w.emitted('closing')).toHaveLength(1)
	})
})
