/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnWriteConfirmDialog renders on the dialog shell (dialog-shell 2.1,
 * REQ-DG-027): CnDialog, Cancel then Confirm, danger for `error`.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */

import { mount } from '@vue/test-utils'
import CnWriteConfirmDialog from '../../src/dialogs/CnWriteConfirmDialog.vue'

const cancel = (w) => w.find('[data-testid="cn-write-confirm-cancel"]')
const ok = (w) => w.find('[data-testid="cn-write-confirm-ok"]')

describe('CnWriteConfirmDialog on the shell', () => {
	it('renders through CnDialog with the title and a confirm width', () => {
		const w = mount(CnWriteConfirmDialog, { props: { message: 'Hold this permit?', title: 'Hold' } })
		const shell = w.findComponent({ name: 'CnDialog' })
		expect(shell.exists()).toBe(true)
		expect(shell.props('name')).toBe('Hold')
		expect(shell.props('defaultWidth')).toBe('confirm')
		expect(shell.props('variant')).toBe('default')
		expect(w.text()).toContain('Hold this permit?')
	})

	it('falls back to "Are you sure?" and "Confirm"', () => {
		const w = mount(CnWriteConfirmDialog, { props: { message: 'Go?' } })
		expect(w.findComponent({ name: 'CnDialog' }).props('name')).toBe('Are you sure?')
		expect(ok(w).text()).toBe('Confirm')
	})

	it('draws Cancel before Confirm and closes with false and true', async () => {
		const w = mount(CnWriteConfirmDialog, { props: { message: 'Go?', confirmLabel: 'Hold' } })
		const html = w.html()
		expect(html.indexOf('cn-write-confirm-cancel')).toBeLessThan(html.indexOf('cn-write-confirm-ok'))
		await cancel(w).trigger('click')
		await ok(w).trigger('click')
		expect(w.emitted('close')).toEqual([[false], [true]])
	})

	it('reads variant error as the danger variant: error fill, Cancel marked for the first focus', () => {
		const w = mount(CnWriteConfirmDialog, { props: { message: 'Close the case?', variant: 'error' } })
		expect(w.findComponent({ name: 'CnDialog' }).props('variant')).toBe('danger')
		expect(ok(w).attributes('variant')).toBe('error')
		expect(cancel(w).attributes('data-cn-dialog-cancel')).toBeDefined()
	})

	it('dismissing the dialog closes with false', () => {
		const w = mount(CnWriteConfirmDialog, { props: { message: 'Go?' } })
		w.findComponent({ name: 'CnDialog' }).vm.$emit('closing')
		expect(w.emitted('close')).toEqual([[false]])
	})
})
