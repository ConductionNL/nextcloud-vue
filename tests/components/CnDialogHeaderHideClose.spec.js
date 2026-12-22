/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dialog that cannot be closed draws no close button, rather than a
 * disabled one (#2636); a loading dialog keeps it, disabled.
 */
import { mount } from '@vue/test-utils'
import CnDialogHeader from '../../src/components/CnDialogHeader/CnDialogHeader.vue'

const close = (w) => w.find('[data-testid="cn-dialog-close"]')

describe('CnDialogHeader close button (#2636)', () => {
	it('is drawn and enabled by default', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Set up' } })
		expect(close(w).exists()).toBe(true)
		expect(close(w).attributes('disabled')).toBeUndefined()
	})

	it('is disabled while noClose (a loading dialog)', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Set up', noClose: true } })
		expect(close(w).exists()).toBe(true)
		expect(close(w).attributes('disabled')).toBeDefined()
	})

	it('is not drawn with hideClose', () => {
		const w = mount(CnDialogHeader, { props: { title: 'Set up', noClose: true, hideClose: true } })
		expect(close(w).exists()).toBe(false)
	})
})
