/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dialog without footer content draws no footer (CnSupportDialog: no
 * hairline and empty strip under its buttons), and the header's close button
 * draws no focus ring on the focus it gets when the dialog opens, only after
 * keyboard use (support-dialog-and-wizard-datasets-1223).
 */
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnDialog from '../../src/components/CnDialog/CnDialog.vue'
import CnDialogHeader from '../../src/components/CnDialogHeader/CnDialogHeader.vue'
import CnSupportDialog from '../../src/components/CnSupportDialog/CnSupportDialog.vue'

const dialog = (w) => w.findComponent({ name: 'NcDialog' })

describe('CnDialog without footer content', () => {
	it('marks the frame so the empty footer box is left out', () => {
		const w = mount(CnDialog, { props: { name: 'Note' }, slots: { default: () => h('p', 'Body') } })
		expect(dialog(w).classes()).toContain('cn-dialog--no-footer')
	})

	it('keeps the footer with an actions slot, a built-in button or passed buttons', () => {
		const withSlot = mount(CnDialog, { props: { name: 'Note' }, slots: { actions: () => h('button', 'Go') } })
		expect(dialog(withSlot).classes()).not.toContain('cn-dialog--no-footer')
		const withButton = mount(CnDialog, { props: { name: 'Note', showClose: true } })
		expect(dialog(withButton).classes()).not.toContain('cn-dialog--no-footer')
		const withPassed = mount(CnDialog, { props: { name: 'Note' }, attrs: { buttons: [{ label: 'OK' }] } })
		expect(dialog(withPassed).classes()).not.toContain('cn-dialog--no-footer')
	})

	it('renders the support dialog with no footer', () => {
		const w = mount(CnSupportDialog, {
			props: {
				appName: 'Integriq',
				appSlug: 'integriq',
				appStoreUrl: 'https://apps.nextcloud.com/apps/integriq',
				featureRequestUrl: 'https://github.com/ConductionNL/integriq/issues/new',
			},
		})
		expect(dialog(w).classes()).toContain('cn-dialog--no-footer')
	})
})

describe('CnDialogHeader close button focus ring', () => {
	const close = (w) => w.find('.cn-dialog-header__close')

	it('is quiet when the dialog opens', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Support' }, attachTo: document.body })
		expect(close(w).classes()).toContain('cn-dialog-header__close--quiet')
		w.unmount()
	})

	it('shows its ring after the first key press', async () => {
		const w = mount(CnDialogHeader, { props: { title: 'Support' }, attachTo: document.body })
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
		await w.vm.$nextTick()
		expect(close(w).classes()).not.toContain('cn-dialog-header__close--quiet')
		w.unmount()
	})

	it('stops listening once unmounted', () => {
		const spy = jest.spyOn(document, 'removeEventListener')
		const w = mount(CnDialogHeader, { props: { title: 'Support' } })
		w.unmount()
		expect(spy).toHaveBeenCalledWith('keydown', expect.any(Function), true)
		spy.mockRestore()
	})
})
