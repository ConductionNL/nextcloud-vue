/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The access purpose dialog: the offered purposes plus "Other", which needs a
 * written purpose before it can be submitted.
 *
 * @spec openspec/specs/detail-access-purpose/spec.md#requirement-a-detail-page-can-ask-for-a-purpose-before-it-opens
 */
import { mount } from '@vue/test-utils'
import CnAccessPurposeDialog from '../../src/dialogs/CnAccessPurposeDialog.vue'

/**
 * Mount the dialog with its parts stubbed.
 *
 * @return {import('@vue/test-utils').VueWrapper} The dialog.
 */
function mountDialog() {
	return mount(CnAccessPurposeDialog, {
		props: { options: [{ value: 'handling', label: 'Handling the case' }, { value: 'other', label: 'ignored' }] },
		global: {
			stubs: {
				CnDialog: { template: '<div><slot /><slot name="actions" /></div>' },
			},
		},
	})
}

describe('CnAccessPurposeDialog', () => {
	it('passes the hint as the radio\'s description slot, which NcCheckboxRadioSwitch ties to the input with aria-describedby (dossiq#6050)', () => {
		const w = mount(CnAccessPurposeDialog, {
			props: { options: [{ value: 'handling', label: 'Behandeling van de zaak', hint: 'Je wordt behandelaar van deze zaak.' }, { value: 'advice', label: 'Advies' }] },
			global: {
				stubs: {
					CnDialog: { template: '<div><slot /><slot name="actions" /></div>' },
					NcCheckboxRadioSwitch: { template: '<label class="radio"><slot /><span v-if="$slots.description" class="radio-description"><slot name="description" /></span></label>' },
				},
			},
		})
		const radios = w.findAll('.radio')
		expect(radios[0].find('.radio-description [data-testid="cn-access-purpose-hint-handling"]').exists()).toBe(true)
		expect(radios[1].find('.radio-description').exists()).toBe(false)
	})

	it('shows the hint of an option under it, and none under an option without one', () => {
		const w = mount(CnAccessPurposeDialog, {
			props: { options: [{ value: 'handling', label: 'Behandeling van de zaak', hint: 'Je wordt behandelaar van deze zaak.' }, { value: 'advice', label: 'Advies' }] },
			global: { stubs: { CnDialog: { template: '<div><slot /><slot name="actions" /></div>' } } },
		})
		expect(w.find('[data-testid="cn-access-purpose-hint-handling"]').text()).toBe('Je wordt behandelaar van deze zaak.')
		expect(w.find('[data-testid="cn-access-purpose-hint-advice"]').exists()).toBe(false)
	})

	it('offers the purposes and Other once', () => {
		const w = mountDialog()
		expect(w.vm.choices.map((choice) => choice.value)).toEqual(['handling', 'other'])
	})

	it('submits a listed purpose without a note', async () => {
		const w = mountDialog()
		await w.setData({ purpose: 'handling', note: 'ignored' })
		w.vm.submit()
		expect(w.emitted('submit')).toEqual([[{ purpose: 'handling', note: '' }]])
	})

	it('needs a written purpose for Other', async () => {
		const w = mountDialog()
		await w.setData({ purpose: 'other', note: '  ' })
		expect(w.vm.complete).toBe(false)
		w.vm.submit()
		expect(w.emitted('submit')).toBeUndefined()
		await w.setData({ note: 'Steekproef van de functionaris gegevensbescherming' })
		w.vm.submit()
		expect(w.emitted('submit')).toEqual([[{ purpose: 'other', note: 'Steekproef van de functionaris gegevensbescherming' }]])
	})
})
