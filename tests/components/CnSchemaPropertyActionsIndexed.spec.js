// SPDX-License-Identifier: EUPL-1.2
// Copyright (C) 2026 Conduction B.V.
//
// The property menu's "Index for filtering and sorting" switch. OpenRegister
// builds a btree index for a property with `indexed: true` on the next table
// sync and drops it again when the flag goes; without this switch an existing
// property's index could be switched on in the add-property form but never
// switched off from the schema editor.

import { mount } from '@vue/test-utils'
import CnSchemaPropertyActions from '../../src/components/CnSchemaFormDialog/CnSchemaPropertyActions.vue'

/**
 * Mount the actions component for one property, the checkboxes stubbed.
 *
 * @param {object} property The property definition.
 * @return {object} The wrapper and the schema it mutates.
 */
function mountActions(property) {
	const schemaItem = { properties: { registratiedatum: property }, required: [] }
	const wrapper = mount(CnSchemaPropertyActions, {
		props: {
			propertyKey: 'registratiedatum',
			property,
			schemaItem,
			availableSchemas: [],
			availableRegisters: [],
		},
		global: {
			stubs: { NcActions: { template: '<div><slot /></div>' }, NcActionInput: true, NcActionButton: true, NcActionCaption: true, NcActionSeparator: true },
			renderStubDefaultSlot: true,
		},
	})
	return { wrapper, schemaItem }
}

/**
 * The checkbox component whose label is the index switch.
 *
 * @param {object} wrapper The mounted wrapper.
 * @return {object} The checkbox wrapper.
 */
function indexSwitch(wrapper) {
	const found = wrapper.findAllComponents({ name: 'NcActionCheckbox' })
		.filter((box) => box.text().includes('Index for filtering and sorting'))
	expect(found).toHaveLength(1)
	return found[0]
}

describe('CnSchemaPropertyActions — index switch', () => {
	it('shows the switch off for a property without the flag and on for an indexed one', () => {
		expect(indexSwitch(mountActions({ type: 'string' }).wrapper).vm.$attrs.modelValue).toBe(false)
		expect(indexSwitch(mountActions({ type: 'string', indexed: true }).wrapper).vm.$attrs.modelValue).toBe(true)
	})

	it('writes indexed true when switched on and false when switched off', async () => {
		const { wrapper, schemaItem } = mountActions({ type: 'string', format: 'date' })
		await indexSwitch(wrapper).vm.$emit('update:modelValue', true)
		expect(schemaItem.properties.registratiedatum.indexed).toBe(true)
		await indexSwitch(wrapper).vm.$emit('update:modelValue', false)
		expect(schemaItem.properties.registratiedatum.indexed).toBe(false)
		// Switching the index does not make the property a facet.
		expect(schemaItem.properties.registratiedatum.facetable).toBeUndefined()
	})
})
