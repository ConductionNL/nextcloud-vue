/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A complaint asks for its category: the dialog follows the schema's
 * show-when and required-when annotations, and a hidden field is not sent.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-property-is-required-by-another-fields-value
 */
import { shallowMount } from '@vue/test-utils'
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'

const COMPLAINT = { field: 'requestType', op: 'eq', value: 'Klacht' }
const SCHEMA = {
	type: 'object',
	properties: {
		requestType: { type: 'string', title: 'Request type', enum: ['Vraag', 'Klacht'] },
		complaintCategory: {
			type: 'string',
			title: 'Complaint category',
			'x-openregister-visible-when': COMPLAINT,
			'x-openregister-required-when': COMPLAINT,
		},
	},
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const mountForm = (item = null) => shallowMount(CnFormDialog, { propsData: { schema: SCHEMA, item }, stubs: { NcDialog: { template: '<div><slot /></div>' } } })
const visibleKeys = (w) => w.vm.visibleFields.map((f) => f.key)

describe('CnFormDialog conditions from the schema', () => {
	it('shows the complaint category only for a complaint', async () => {
		const w = mountForm()
		await tick()
		w.vm.updateField('requestType', 'Klacht')
		expect(visibleKeys(w)).toContain('complaintCategory')
		w.vm.updateField('requestType', 'Vraag')
		expect(visibleKeys(w)).not.toContain('complaintCategory')
	})

	it('refuses a complaint without a category, naming the field', async () => {
		const w = mountForm()
		await tick()
		w.vm.updateField('requestType', 'Klacht')
		expect(w.vm.visibleFields.find((f) => f.key === 'complaintCategory').required).toBe(true)
		expect(w.vm.validate()).toBe(false)
		expect(w.vm.errors.complaintCategory).toBeTruthy()
		w.vm.updateField('complaintCategory', 'Bejegening')
		expect(w.vm.validate()).toBe(true)
	})

	it('leaves a hidden category out of the payload', async () => {
		const w = mountForm()
		await tick()
		w.vm.updateField('requestType', 'Klacht')
		w.vm.updateField('complaintCategory', 'Bejegening')
		w.vm.updateField('requestType', 'Vraag')
		await w.vm.$nextTick()
		w.vm.pruneHiddenFields()
		expect(Object.hasOwn(w.vm.formData, 'complaintCategory')).toBe(false)
	})
})

describe('CnFormPage requiredWhen', () => {
	const FIELDS = [
		{ key: 'requestType', type: 'select', label: 'Request type', options: ['Vraag', 'Klacht'] },
		{ key: 'complaintCategory', type: 'text', label: 'Complaint category', visibleWhen: COMPLAINT, requiredWhen: COMPLAINT },
	]
	const mountPage = () => shallowMount(CnFormPage, { propsData: { fields: FIELDS } })

	it('marks and checks the field while its condition holds', async () => {
		const w = mountPage()
		await tick()
		const field = FIELDS[1]
		w.vm.formData = { ...w.vm.formData, requestType: 'Vraag' }
		expect(w.vm.isFieldRequired(field)).toBe(false)
		w.vm.formData = { ...w.vm.formData, requestType: 'Klacht' }
		expect(w.vm.isFieldRequired(field)).toBe(true)
		expect(w.vm.withConditionalRequired(field).validation.required).toBe(true)
	})
})
