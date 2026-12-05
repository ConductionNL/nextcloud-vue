/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A functional administrator sets Show when and Required when on a property
 * in the schema editor; the property carries the annotation the forms read.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-an-administrator-sets-conditions-without-code
 */
import { mount } from '@vue/test-utils'
import CnSchemaPropertyActions from '../../src/components/CnSchemaFormDialog/CnSchemaPropertyActions.vue'
import { fieldsFromSchema } from '../../src/utils/schema.js'

const VISIBLE = 'x-openregister-visible-when'
const REQUIRED = 'x-openregister-required-when'

function mountActions() {
	const schemaItem = {
		properties: {
			requestType: { type: 'string', title: 'Request type' },
			complaintCategory: { type: 'string', title: 'Complaint category' },
		},
		required: [],
	}
	const wrapper = mount(CnSchemaPropertyActions, {
		props: {
			propertyKey: 'complaintCategory',
			property: schemaItem.properties.complaintCategory,
			schemaItem,
		},
		global: { stubs: { NcActions: true, NcActionInput: true, NcActionButton: true, NcActionCaption: true, NcActionSeparator: true, NcActionCheckbox: true } },
	})
	return { wrapper, schemaItem }
}

describe('CnSchemaPropertyActions conditions', () => {
	it('offers the other properties, by title', () => {
		const { wrapper } = mountActions()
		expect(wrapper.vm.conditionFieldOptions).toEqual([{ id: 'requestType', label: 'Request type' }])
		expect(wrapper.vm.conditionAnnotations.map((c) => c.annotation)).toEqual([VISIBLE, REQUIRED])
	})

	it('writes the annotation from property, operator and value, and the form follows it', () => {
		const { wrapper, schemaItem } = mountActions()
		wrapper.vm.updateCondition('complaintCategory', VISIBLE, 'field', { id: 'requestType', label: 'Request type' })
		wrapper.vm.updateCondition('complaintCategory', VISIBLE, 'value', 'Klacht')
		expect(schemaItem.properties.complaintCategory[VISIBLE]).toEqual({ field: 'requestType', op: 'eq', value: 'Klacht' })
		const field = fieldsFromSchema(schemaItem).find((f) => f.key === 'complaintCategory')
		expect(field.visibleWhen).toEqual({ field: 'requestType', op: 'eq', value: 'Klacht' })
	})

	it('drops the value for empty, and clearing removes the key', () => {
		const { wrapper, schemaItem } = mountActions()
		wrapper.vm.updateCondition('complaintCategory', REQUIRED, 'field', { id: 'requestType' })
		wrapper.vm.updateCondition('complaintCategory', REQUIRED, 'value', 'x')
		wrapper.vm.updateCondition('complaintCategory', REQUIRED, 'op', { id: 'notEmpty' })
		expect(schemaItem.properties.complaintCategory[REQUIRED]).toEqual({ field: 'requestType', op: 'notEmpty' })
		wrapper.vm.clearCondition('complaintCategory', REQUIRED)
		expect(Object.hasOwn(schemaItem.properties.complaintCategory, REQUIRED)).toBe(false)
		wrapper.vm.updateCondition('complaintCategory', VISIBLE, 'field', { id: 'requestType' })
		wrapper.vm.updateCondition('complaintCategory', VISIBLE, 'field', null)
		expect(Object.hasOwn(schemaItem.properties.complaintCategory, VISIBLE)).toBe(false)
	})

	it('labels every condition select for assistive technology (inputLabel)', async () => {
		const { wrapper } = mountActions()
		wrapper.vm.updateCondition('complaintCategory', VISIBLE, 'field', { id: 'requestType' })
		await wrapper.setProps({ property: wrapper.props('schemaItem').properties.complaintCategory })
		const selects = wrapper.findAllComponents({ name: 'NcActionInput' }).filter((w) => w.attributes('type') === 'multiselect' || w.props('type') === 'multiselect')
		const labels = selects.map((w) => w.attributes('inputlabel') || w.props('inputLabel'))
		expect(labels).toEqual(expect.arrayContaining(['Show when: property', 'Show when: operator', 'Required when: property']))
		expect(labels.every((label) => typeof label === 'string' && label !== '')).toBe(true)
	})
})
