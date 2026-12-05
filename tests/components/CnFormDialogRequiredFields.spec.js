/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * One administration requires a cost centre: the host passes
 * `requiredFields` and both forms mark and check the field.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-host-adds-required-fields-at-runtime
 */
import { shallowMount } from '@vue/test-utils'
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const SCHEMA = {
	slug: 'supplier-invoice',
	type: 'object',
	required: ['number'],
	properties: {
		number: { type: 'string', title: 'Number' },
		costCenterCode: { type: 'string', title: 'Cost centre' },
	},
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const mountDialog = (requiredFields) => shallowMount(CnFormDialog, { propsData: { schema: SCHEMA, item: null, requiredFields }, stubs: { NcDialog: { template: '<div><slot /></div>' } } })
const field = (w, key) => w.vm.visibleFields.find((f) => f.key === key)

describe('CnFormDialog requiredFields', () => {
	it('marks the host-required field and refuses it empty', async () => {
		const w = mountDialog(['costCenterCode'])
		await tick()
		expect(field(w, 'costCenterCode').required).toBe(true)
		expect(field(w, 'number').required).toBe(true)
		w.vm.updateField('number', 'F-1')
		expect(w.vm.validate()).toBe(false)
		expect(w.vm.errors.costCenterCode).toBeTruthy()
		w.vm.updateField('costCenterCode', 'KP-100')
		expect(w.vm.validate()).toBe(true)
	})

	it('leaves the field optional without the prop', async () => {
		const w = mountDialog(undefined)
		await tick()
		expect(field(w, 'costCenterCode').required).toBeFalsy()
	})

	it('keeps a host-required field required when its requiredWhen does not hold', async () => {
		const w = shallowMount(CnFormDialog, {
			propsData: { schema: SCHEMA, item: null, requiredFields: ['costCenterCode'], fieldOverrides: { costCenterCode: { requiredWhen: { field: 'number', op: 'eq', value: 'X' } } } },
			stubs: { NcDialog: { template: '<div><slot /></div>' } },
		})
		await tick()
		expect(field(w, 'costCenterCode').required).toBe(true)
	})
})

describe('CnFormPage requiredFields', () => {
	it('marks and checks a listed field', async () => {
		const fields = [{ key: 'costCenterCode', type: 'text', label: 'Cost centre' }]
		const w = shallowMount(CnFormPage, { propsData: { fields, requiredFields: ['costCenterCode'] } })
		await tick()
		expect(w.vm.isFieldRequired(fields[0])).toBe(true)
		expect(w.vm.withConditionalRequired(fields[0]).validation.required).toBe(true)
		await w.setProps({ requiredFields: [] })
		expect(w.vm.isFieldRequired(fields[0])).toBe(false)
	})
})

describe('CnIndexPage forwards requiredFields', () => {
	const formRequiredFields = (requiredFields, formSchema) => CnIndexPage.computed.formRequiredFields.call({ requiredFields, formSchema })

	it('passes a list as given and picks the schema entry from a map', () => {
		expect(formRequiredFields(['a'], SCHEMA)).toEqual(['a'])
		expect(formRequiredFields({ 'supplier-invoice': ['costCenterCode'], other: ['x'] }, SCHEMA)).toEqual(['costCenterCode'])
		expect(formRequiredFields({ 42: ['byId'] }, { id: 42 })).toEqual(['byId'])
		expect(formRequiredFields({ other: ['x'] }, SCHEMA)).toEqual([])
		expect(formRequiredFields(null, SCHEMA)).toEqual([])
	})

	it('accepts config.requiredFields in a v2 manifest', () => {
		const manifest = (requiredFields) => ({
			$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
			version: '2.0.0',
			menu: [],
			pages: [{ id: 'invoices', route: '/invoices', type: 'index', title: 'Invoices', config: { register: 'r', schema: 'supplier-invoice', requiredFields } }],
		})
		expect(validateManifestV2(manifest(['costCenterCode'])).valid).toBe(true)
		expect(validateManifestV2(manifest({ 'supplier-invoice': ['costCenterCode'] })).valid).toBe(true)
		expect(validateManifestV2(manifest('costCenterCode')).valid).toBe(false)
	})
})
