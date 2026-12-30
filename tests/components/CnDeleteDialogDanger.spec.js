/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The single-item delete is a danger confirm on the shell (REQ-DG-026): it
 * opens on Cancel, not on the header's close button. Found live on portaliq's
 * Glossary delete (dialog-shell 4.3).
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
 */
import { mount } from '@vue/test-utils'
import CnDeleteDialog from '../../src/components/CnDeleteDialog/CnDeleteDialog.vue'
import CnDialog from '../../src/components/CnDialog/CnDialog.vue'

describe('CnDeleteDialog danger confirm', () => {
	it('declares the danger variant and marks Cancel for the shell', () => {
		const w = mount(CnDeleteDialog, { props: { item: { id: 'g1', title: 'Woo-verzoek' } } })
		expect(w.findComponent(CnDialog).props('variant')).toBe('danger')
		const cancel = w.find('[data-cn-dialog-cancel]')
		expect(cancel.exists()).toBe(true)
		expect(cancel.text()).toBe('Cancel')
	})
})
