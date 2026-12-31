/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A confirm dialog with a `reasonLabel` asks for a reason and sends it with
 * its `confirm` event; a required reason keeps Confirm disabled while empty.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-ask-for-a-reason
 */
import { mount } from '@vue/test-utils'
import CnConfirmDialog from '../../src/dialogs/CnConfirmDialog.vue'

const stubs = {
	NcButton: {
		name: 'NcButton',
		props: ['disabled'],
		emits: ['click'],
		template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
	},
	NcTextArea: {
		name: 'NcTextArea',
		props: ['modelValue', 'label', 'required'],
		emits: ['update:modelValue'],
		template: '<textarea :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
	},
}

const confirmButton = (w) => w.find('[data-testid="cn-confirm-dialog-confirm"]')

describe('CnConfirmDialog reason', () => {
	it('shows no reason field without a reasonLabel and confirms without a payload', async () => {
		const w = mount(CnConfirmDialog, { global: { stubs } })

		expect(w.find('[data-testid="cn-confirm-dialog-reason"]').exists()).toBe(false)
		await confirmButton(w).trigger('click')
		expect(w.emitted('confirm')).toEqual([[]])
	})

	it('keeps Confirm disabled while a required reason is empty or blank', async () => {
		const w = mount(CnConfirmDialog, { props: { reasonLabel: 'Reason', reasonRequired: true }, global: { stubs } })
		const field = w.find('[data-testid="cn-confirm-dialog-reason"]')

		expect(field.attributes('aria-label')).toBe('Reason')
		expect(confirmButton(w).attributes('disabled')).toBeDefined()
		await field.setValue('   ')
		expect(confirmButton(w).attributes('disabled')).toBeDefined()
		w.vm.executeConfirm()
		expect(w.emitted('confirm')).toBeUndefined()
	})

	it('sends the trimmed reason with the confirm event', async () => {
		const w = mount(CnConfirmDialog, { props: { reasonLabel: 'Reason', reasonRequired: true }, global: { stubs } })

		await w.find('[data-testid="cn-confirm-dialog-reason"]').setValue('  Missing invoice ')
		expect(confirmButton(w).attributes('disabled')).toBeUndefined()
		await confirmButton(w).trigger('click')

		expect(w.emitted('confirm')).toEqual([[{ reason: 'Missing invoice' }]])
	})

	it('lets an optional reason stay empty', async () => {
		const w = mount(CnConfirmDialog, { props: { reasonLabel: 'Note' }, global: { stubs } })

		await confirmButton(w).trigger('click')

		expect(w.emitted('confirm')).toEqual([[{ reason: '' }]])
	})
})
