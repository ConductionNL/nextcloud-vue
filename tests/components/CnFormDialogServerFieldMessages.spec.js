/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A refused save shows the server's message under the field it names.
 * OpenRegister answers 422 with `errors: [{ property, keyword, message }]`;
 * that array has to land under the field, not as numbered keys nobody reads.
 *
 * @spec openspec/changes/modelling-validation-messages/specs/schema-validation-messages/spec.md
 */

import { mount } from '@vue/test-utils'
import CnFormDialog from '@/components/CnFormDialog/CnFormDialog.vue'
import { fieldErrorsFrom } from '@/utils/fieldErrors.js'

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: { props: ['error', 'helperText'], template: '<div class="stub-text-field">{{ helperText }}</div>' },
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
	CnJsonViewer: true,
}

const schema = {
	title: 'Adres',
	properties: {
		postcode: { type: 'string', title: 'Postcode' },
		address: { type: 'object', title: 'Adres', properties: { street: { type: 'string' } } },
	},
}

describe('fieldErrorsFrom', () => {
	it('keys OpenRegister error entries by their top-level property', () => {
		expect(fieldErrorsFrom([
			{ property: 'postcode', keyword: 'pattern', message: 'Vul een postcode in als 1234 AB.' },
			{ property: 'address.street', keyword: 'required', message: 'Straat is verplicht.' },
		])).toEqual({
			postcode: 'Vul een postcode in als 1234 AB.',
			address: 'Straat is verplicht.',
		})
	})

	it('keeps the first message per field and skips entries without a property', () => {
		expect(fieldErrorsFrom([
			{ property: 'postcode', message: 'Eerste' },
			{ property: 'postcode', message: 'Tweede' },
			{ property: null, message: 'Geen veld' },
			{ message: 'Ook geen veld' },
		])).toEqual({ postcode: 'Eerste' })
	})

	it('passes a field map through, taking the first of a list', () => {
		expect(fieldErrorsFrom({ postcode: 'Fout', street: ['Leeg', 'Te kort'], city: { message: 'Onbekend' } }))
			.toEqual({ postcode: 'Fout', street: 'Leeg', city: 'Onbekend' })
	})

	it('answers an empty map for nothing usable', () => {
		expect(fieldErrorsFrom(null)).toEqual({})
		expect(fieldErrorsFrom('Validation failed')).toEqual({})
	})
})

describe('CnFormDialog shows the returned message under the field', () => {
	it('puts an OpenRegister 422 entry under its field and keeps the form open', async () => {
		const wrapper = mount(CnFormDialog, { propsData: { schema, item: null }, stubs })
		wrapper.vm.loading = true
		wrapper.vm.setValidationErrors([
			{ property: 'postcode', keyword: 'pattern', message: 'Vul een postcode in als 1234 AB.' },
		], 'Validation failed')
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.result).toBeNull()
		expect(wrapper.vm.errors).toEqual({ postcode: 'Vul een postcode in als 1234 AB.' })
		expect(wrapper.vm.errors[0]).toBeUndefined()
		expect(wrapper.html()).toContain('Vul een postcode in als 1234 AB.')
	})

	it('still takes a field map as before', async () => {
		const wrapper = mount(CnFormDialog, { propsData: { schema, item: null }, stubs })
		wrapper.vm.setValidationErrors({ postcode: 'Postcode is verplicht' }, null)
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.errors.postcode).toBe('Postcode is verplicht')
	})
})
